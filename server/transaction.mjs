// SQLite-backed Durable Objects provide a synchronous callback instead of
// SQL transaction statements. All writes below must stay in the same turn.
export function transaction(db, work) {
  if (db.transactionSync) return db.transactionSync(work)
  db.exec('SAVEPOINT cronline_atomic')
  try {
    const value = work()
    db.exec('RELEASE cronline_atomic')
    return value
  } catch (error) {
    db.exec('ROLLBACK TO cronline_atomic; RELEASE cronline_atomic')
    throw error
  }
}
