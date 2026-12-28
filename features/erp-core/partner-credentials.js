// New partner accounts use name initials and the last four mobile digits.
function partnerCredentials(name, mobile) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  const initial = (word) => word.match(/\p{L}/u)?.[0] || "";
  const initials = words.length
    ? initial(words[0]) + (words.length > 1 ? initial(words.at(-1)) : "")
    : "";
  let phone = String(mobile || "").trim();
  if (/[^\d\s()+-]/.test(phone)) phone = "";
  phone = phone.replace(/\D/g, "");
  if (phone.length === 12 && phone.startsWith("91")) phone = phone.slice(2);
  if (!initials) throw Object.assign(new Error("Enter a valid partner name."), { status: 400 });
  if (!/^[6-9]\d{9}$/.test(phone)) {
    throw Object.assign(new Error("Enter a valid 10-digit partner mobile number."), { status: 400 });
  }
  return { username: initials.toUpperCase() + phone.slice(-4), password: phone };
}

export default { partnerCredentials };
