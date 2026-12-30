-- New rows are normalized (NFC) when saved. These are the Bangla letters that NFC writes as two
-- code points: ড় ঢ় য়.
UPDATE dictations SET text = replace(replace(replace(text,
  char(0x09DC), char(0x09A1, 0x09BC)),
  char(0x09DD), char(0x09A2, 0x09BC)),
  char(0x09DF), char(0x09AF, 0x09BC));
