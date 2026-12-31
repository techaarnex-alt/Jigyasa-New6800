import { Fragment, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { attachEvents } from "./events.jsx";
import { attachSurface } from "./surface.js";
import { boot } from "./boot.js";
import { AmountEditDialog } from "./AmountEditDialog.jsx";
import { PlotSizeDialog } from "./PlotSizeDialog.jsx";
import { attachAmountEditing } from "./amountEditing.js";
import { api } from "./session.js";
import { attachLiveUpdates } from "./liveUpdates.js";

export default function StaffSoftware() {
  const [screen, setScreen] = useState({ revision: 0, content: null });
  const [notice, setNotice] = useState({ message: "", type: "" });

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const detach = attachSurface({
      setScreen(content, keep) {
        flushSync(() =>
          setScreen((previous) => ({
            revision: previous.revision + (keep ? 0 : 1),
            content,
          })),
        );
      },
      setNotice(message, type) {
        clearTimeout(timer);
        setNotice({ message, type });
        timer = setTimeout(() => setNotice({ message: "", type: "" }), 3800);
      },
    });
    attachEvents(controller.signal);
    attachAmountEditing(api, controller.signal);
    attachLiveUpdates(controller.signal);
    queueMicrotask(() => {
      if (!controller.signal.aborted) void boot();
    });
    return () => {
      controller.abort();
      clearTimeout(timer);
      detach();
    };
  }, []);

  return (
    <>
      <div id="app" aria-live="polite">
        <Fragment key={screen.revision}>{screen.content}</Fragment>
      </div>
      <AmountEditDialog />
      <PlotSizeDialog />
      <div
        id="notice"
        className={
          notice.message
            ? "notice show " + (notice.type === "error" ? "error" : "")
            : "notice"
        }
        role="status"
      >
        {notice.message}
      </div>
    </>
  );
}
