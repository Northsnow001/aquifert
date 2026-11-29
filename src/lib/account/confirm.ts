/** The member must type their own email and tick the box. The server still checks the session. */
export function deletionConfirmed(typed: string, email: string, confirm: string) {
  const expected = email.trim().toLowerCase();
  return confirm === "yes" && expected.includes("@") && typed.trim().toLowerCase() === expected;
}
