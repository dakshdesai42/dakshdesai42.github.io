export interface Payment { from: number; to: number; cents: number }

/* SpendWise's approach to group debts: the biggest debtor pays the biggest
   creditor until everyone is even. Works in whole cents. */
export const settleUp = (paid: number[]): Payment[] => {
  const total = paid.reduce((sum, c) => sum + c, 0);
  const share = Math.floor(total / paid.length);
  const extra = total - share * paid.length; // leftover cents go to the first people
  const balances = paid.map((cents, who) => ({ who, owed: cents - share - (who < extra ? 1 : 0) }));
  const payments: Payment[] = [];
  for (;;) {
    balances.sort((a, b) => a.owed - b.owed);
    const debtor = balances[0];
    const creditor = balances[balances.length - 1];
    const cents = Math.min(-debtor.owed, creditor.owed);
    if (cents <= 0) return payments;
    debtor.owed += cents;
    creditor.owed -= cents;
    payments.push({ from: debtor.who, to: creditor.who, cents });
  }
};
