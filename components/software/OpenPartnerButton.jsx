export function OpenPartnerButton({ id, name }) {
  return (
    <button
      type="button"
      className="btn btn-gold btn-small"
      data-action="open-partner-account"
      data-id={id}
      aria-label={"Open account of " + name}
    >
      Open account
    </button>
  );
}
