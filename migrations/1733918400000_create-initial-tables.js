exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.createTable(
    "questions",
    {
      id: {
        type: "uuid",
        primaryKey: true,
        default: pgm.func("gen_random_uuid()"),
      },
      question: { type: "text", notNull: true },
      options: { type: "jsonb", notNull: true },
      answer: { type: "text", notNull: true },
      comment: { type: "text", notNull: true, default: "" },
      topics: { type: "jsonb", notNull: true, default: "[]" },
      times_correct: { type: "integer", notNull: true, default: 0 },
      times_wrong: { type: "integer", notNull: true, default: 0 },
      answered_at: { type: "timestamptz" },
      created_at: {
        type: "timestamptz",
        notNull: true,
        default: pgm.func("now()"),
      },
    },
    { ifNotExists: true },
  );

  pgm.createTable(
    "users",
    {
      id: {
        type: "uuid",
        primaryKey: true,
        default: pgm.func("gen_random_uuid()"),
      },
      username: { type: "varchar(60)", notNull: true, unique: true },
      password_hash: { type: "text", notNull: true },
      features: { type: "text[]", notNull: true, default: "{}" },
      created_at: {
        type: "timestamptz",
        notNull: true,
        default: pgm.func("now()"),
      },
      updated_at: {
        type: "timestamptz",
        notNull: true,
        default: pgm.func("now()"),
      },
    },
    { ifNotExists: true },
  );

  pgm.createTable(
    "sessions",
    {
      id: {
        type: "uuid",
        primaryKey: true,
        default: pgm.func("gen_random_uuid()"),
      },
      token: { type: "varchar(96)", notNull: true, unique: true },
      user_id: {
        type: "uuid",
        notNull: true,
        references: '"users"',
        onDelete: "CASCADE",
      },
      expires_at: { type: "timestamptz", notNull: true },
      created_at: {
        type: "timestamptz",
        notNull: true,
        default: pgm.func("now()"),
      },
    },
    { ifNotExists: true },
  );
};

exports.down = (pgm) => {
  pgm.dropTable("sessions", { ifExists: true });
  pgm.dropTable("users", { ifExists: true });
  pgm.dropTable("questions", { ifExists: true });
};
