// A small synchronous subset of DatabaseSync. Request handlers own their
// transaction boundaries. SQLite changes() excludes index and trigger writes.
export function database(storage) {
  const { sql } = storage
  return {
    transactionSync: (work) => storage.transactionSync(work),
    exec: (query) => sql.exec(query).toArray(),
    prepare(query) {
      return {
        all: (...values) => sql.exec(query, ...values).toArray(),
        get: (...values) => sql.exec(query, ...values).toArray()[0],
        run(...values) {
          sql.exec(query, ...values).toArray()
          return sql.exec('SELECT changes() AS changes').one()
        },
      }
    },
  }
}
