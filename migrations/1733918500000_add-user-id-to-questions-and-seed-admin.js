exports.shorthands = undefined;

exports.up = async (pgm) => {
  await pgm.db.query(`
    ALTER TABLE questions
    ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
  `);
};

exports.down = (pgm) => {
  pgm.dropColumns("questions", ["user_id"], { ifExists: true });
};
