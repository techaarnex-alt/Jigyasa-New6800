import { useEffect, useRef, useState } from "react";
import { api, showNotice } from "./session.js";
import { state } from "./state.js";
import { erpFetch } from "../../features/local-storage/transport.js";

// Phone screenshots are large, so shrink them to a readable JPEG before upload.
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

// Saved photos need the login token, so they are fetched instead of linked.
async function loadProof(id) {
  const response = await erpFetch("/api/payment-proofs/" + encodeURIComponent(id), {
    headers: { Authorization: `Bearer ${state.token}` },
  });
  if (!response.ok) throw new Error("The photo could not be loaded.");
  return URL.createObjectURL(await response.blob());
}

// Details and a photo that are compulsory for each of these payment modes.
const proofModes = {
  UPI: {
    key: "upiProof",
    photo: "Payment screenshot / photo",
    fields: [
      { name: "upiTransactionId", label: "UPI transaction ID (UTR)", required: true, maxLength: 40 },
      { name: "upiPayerId", label: "Payer UPI ID", maxLength: 120, placeholder: "name@bank" },
    ],
  },
  "RTGS / NEFT": {
    key: "bankProof",
    photo: "Transfer receipt / screenshot",
    fields: [
      { name: "bankUtr", label: "UTR / transaction number", required: true, maxLength: 30 },
      { name: "bankTransferDate", label: "Transfer date", required: true, type: "date" },
      { name: "bankSenderName", label: "Sender bank name", required: true, maxLength: 80 },
      { name: "bankSenderHolder", label: "Sender account holder name", required: true, maxLength: 120 },
      // "remember" fields start with what the last booking used: it is usually the same company account.
      { name: "bankReceiverName", label: "Receiver bank name", required: true, maxLength: 80, remember: true },
      { name: "bankReceiverHolder", label: "Receiver account holder name", required: true, maxLength: 120, remember: true },
      { name: "bankReceiverAccount", label: "Receiver account number", required: true, maxLength: 18, inputMode: "numeric", pattern: "[0-9]{9,18}", title: "Enter the account number, 9 to 18 digits", remember: true },
      { name: "bankReceiverIfsc", label: "Receiver IFSC code", maxLength: 11, pattern: "[A-Za-z]{4}0[A-Za-z0-9]{6}", title: "11 characters, for example SBIN0001234", remember: true },
    ],
  },
  Cheque: {
    key: "chequeProof",
    photo: "Cheque photo",
    fields: [
      { name: "chequeNumber", label: "Cheque number", required: true, maxLength: 6, inputMode: "numeric", pattern: "[0-9]{6}", title: "Enter the 6-digit cheque number" },
      { name: "chequeDate", label: "Cheque date", required: true, type: "date" },
      { name: "chequeBank", label: "Bank name", required: true, maxLength: 80 },
      { name: "chequeBranch", label: "Branch", required: true, maxLength: 80 },
      { name: "chequeHolder", label: "Account holder name", required: true, maxLength: 120 },
    ],
  },
};

// The value used in the most recent booking that has one (records are newest first).
function lastUsed(name) {
  const prefix = "REGISTRATION_FORM:";
  for (const record of state.records) {
    if (record.module !== "registration" || !String(record.notes || "").startsWith(prefix)) continue;
    try {
      const value = JSON.parse(record.notes.slice(prefix.length))[name];
      if (value) return value;
    } catch {
      // An unreadable record simply offers nothing.
    }
  }
  return "";
}

export function PaymentProof({ initial }) {
  const target = useRef(null);
  const [mode, setMode] = useState(initial.paymentMode || "Cash");

  useEffect(() => {
    const form = target.current.closest("form");
    const update = () => setMode(String(new FormData(form).get("paymentMode") || ""));
    form.addEventListener("change", update);
    return () => form.removeEventListener("change", update);
  }, []);

  return (
    <div ref={target} className="registration-field full" hidden={!proofModes[mode]}>
      {proofModes[mode] && <ProofFields key={mode} config={proofModes[mode]} initial={initial} />}
    </div>
  );
}

// Uploads the chosen photo at once and keeps its id until the form is submitted.
export function usePhotoUpload(saved, message) {
  const [proof, setProof] = useState(saved);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (saved) loadProof(saved).then(setPreview, (error) => showNotice(error.message, "error"));
  }, [saved]);

  async function choose(event) {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    setBusy(true);
    input.setCustomValidity("Please wait, the photo is still uploading.");
    try {
      const image = await shrink(file);
      const result = await api("/api/payment-proofs", { method: "POST", body: JSON.stringify({ image }) });
      setProof(result.id);
      setPreview(image);
      showNotice(message);
    } catch (error) {
      input.value = "";
      showNotice(error.message || "Choose a JPG or PNG photo.", "error");
    } finally {
      input.setCustomValidity("");
      setBusy(false);
    }
  }

  return { proof, preview, busy, choose };
}

function ProofFields({ config, initial }) {
  const saved = initial[config.key] || "";
  const { proof, preview, busy, choose } = usePhotoUpload(saved, "Payment photo attached. Submit the form to save it.");

  return (
    <div className="registration-fields">
      {config.fields.map(({ name, label, remember, ...input }) => (
        <label className="registration-field" key={name}>
          <span>{input.required ? "* " + label : label}</span>
          <input name={name} defaultValue={initial[name] || (remember && !saved ? lastUsed(name) : "")} {...input} />
        </label>
      ))}
      <label className="registration-field full">
        <span>{"* " + config.photo}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" required={!proof} onChange={choose} />
      </label>
      <input type="hidden" name={config.key} value={proof} readOnly />
      {busy && <p className="registration-inventory-note full">Uploading photo…</p>}
      {preview && <img className="upi-proof-preview full" src={preview} alt={config.photo} />}
    </div>
  );
}

export function ProofButton({ id, label }) {
  const dialog = useRef(null);
  const [url, setUrl] = useState("");

  async function show() {
    try {
      setUrl(url || (await loadProof(id)));
      dialog.current.showModal();
    } catch (error) {
      showNotice(error.message, "error");
    }
  }

  return (
    <>
      <button type="button" className="btn btn-soft btn-small" onClick={show}>
        {label}
      </button>
      <dialog ref={dialog} className="upi-proof-dialog">
        <button type="button" className="btn btn-outline btn-small" onClick={() => dialog.current.close()}>
          Close
        </button>
        {url && <img src={url} alt={label} />}
      </dialog>
    </>
  );
}
