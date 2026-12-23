export function AmountEditDialog() {
  return (
    <dialog id="amount-edit-dialog" className="amount-edit-dialog" aria-labelledby="amount-edit-title">
      <form method="dialog">
        <h2 id="amount-edit-title">Edit amount</h2>
        <label className="field">
          <span>Edit password</span>
          <input type="password" name="password" autoComplete="off" maxLength="512" required />
        </label>
        <p className="login-error" data-amount-edit-error="" role="alert" />
        <div className="action-row">
          <button type="button" className="btn btn-outline" data-close-amount-edit="">Cancel</button>
          <button type="submit" className="btn btn-gold">Unlock</button>
        </div>
      </form>
    </dialog>
  );
}
