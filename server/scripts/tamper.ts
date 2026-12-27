// For the live demo: plays a dishonest administrator who opens the database
// and turns a bad review into a good one. The Trust page then shows the damage.
// Run "npm run seed" afterwards to restore the demo data.
import { db } from '../db.ts'

const review = db.prepare('SELECT id, rating, comment FROM reviews WHERE rating = 1 ORDER BY id LIMIT 1').get()

if (!review) {
  console.log('There is no 1-star review to change. Run "npm run seed" first.')
} else {
  db.exec('DROP TRIGGER reviews_no_update')
  db.prepare('UPDATE reviews SET rating = 5 WHERE id = ?').run(review.id)
  db.exec(`CREATE TRIGGER reviews_no_update BEFORE UPDATE ON reviews
           BEGIN SELECT RAISE(ABORT, 'Reviews cannot be edited'); END`)
  console.log(`Review #${review.id} ("${review.comment}") was secretly changed from 1 to 5 stars.`)
  console.log('Open the Trust page and check the reviews.')
}
