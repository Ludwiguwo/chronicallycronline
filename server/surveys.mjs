// An original site question. Use a new ID if the question or meanings change,
// so earlier votes can never be reinterpreted as answers to a new question.
export const survey = {
  id: 'next-upgrade-1',
  question: 'Which upgrade are you planning next?',
  choices: [
    { id: 'weapon', label: 'Weapons' },
    { id: 'armor', label: 'Armor' },
    { id: 'accessories', label: 'Accessories' },
    { id: 'life', label: 'Life skill gear' },
    { id: 'mount', label: 'Horse or ship gear' },
  ],
}

export function attachSurvey(router, db, signedIn, postLimit) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS survey_answers (survey TEXT NOT NULL,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,choice TEXT NOT NULL,PRIMARY KEY(survey,user)); CREATE INDEX IF NOT EXISTS survey_answers_user ON survey_answers(user)',
  )
  const tally = db.prepare('SELECT choice,COUNT(*) AS n FROM survey_answers WHERE survey=? GROUP BY choice')
  const own = db.prepare('SELECT choice FROM survey_answers WHERE survey=? AND user=?')
  const upsert = db.prepare(
    'INSERT INTO survey_answers(survey,user,choice) VALUES(?,?,?) ON CONFLICT(survey,user) DO UPDATE SET choice=excluded.choice',
  )
  const remove = db.prepare('DELETE FROM survey_answers WHERE survey=? AND user=?')
  function summary(req, res) {
    const counts = new Map(tally.all(survey.id).map((result) => [result.choice, result.n]))
    const choices = survey.choices.map((row) => ({ ...row, votes: counts.get(row.id) ?? 0 }))
    const mine = req.account ? own.get(survey.id, req.account.id)?.choice : null
    res.json({ id: survey.id, question: survey.question, choices, mine: mine ?? null })
  }
  function answer(req, res) {
    const { userId, choice } = req.body ?? {}
    if (userId !== req.account.id)
      return res.status(401).json({ message: 'Your account changed. Refresh before voting.' })
    if (req.params.id !== survey.id)
      return res.status(404).json({ message: 'This poll has ended. Refresh for the latest question.' })
    if (req.method === 'DELETE') remove.run(survey.id, userId)
    else {
      if (!survey.choices.some((item) => item.id === choice))
        return res.status(400).json({ message: 'Choose one listed option.' })
      upsert.run(survey.id, userId, choice)
    }
    summary(req, res)
  }
  router.get('/survey', summary)
  router.put('/survey/:id', signedIn, postLimit, answer)
  router.delete('/survey/:id', signedIn, postLimit, answer)
}
