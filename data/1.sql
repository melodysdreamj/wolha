-- One row a member: their progress as a small document. rev grows by one with every write.
-- aside holds the text of a row that could not be read, until the next one like it.
CREATE TABLE progress (
    person TEXT PRIMARY KEY,
    rev INTEGER NOT NULL,
    doc TEXT NOT NULL,
    aside TEXT
);
