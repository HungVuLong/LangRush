-- LangRush P04 question system
-- V3__question_system.sql  (additive, non-destructive)

-- Language filtering + explanations.
ALTER TABLE vocabulary ADD COLUMN IF NOT EXISTS language VARCHAR(16) NOT NULL DEFAULT 'ja';
ALTER TABLE vocabulary ADD COLUMN IF NOT EXISTS explanation VARCHAR(2000);

CREATE INDEX IF NOT EXISTS idx_vocabulary_language_difficulty ON vocabulary(language, difficulty);

-- ---------------------------------------------------------------------------
-- Seed test data (safe; ON CONFLICT DO NOTHING relies on uq_vocabulary_japanese_category_type from V2)
-- IT Japanese, language 'ja'. categories vocabulary/grammar/business/it. types translation/image/sentence.
-- ---------------------------------------------------------------------------

-- EASY: basic vocabulary, word translation, simple recognition
INSERT INTO vocabulary (japanese, romaji, english, category, difficulty, question_type, language, explanation, metadata)
VALUES
  ('バグ','bagu','Bug','it','easy','translation','ja','「バグ」= a defect/error in software (JP loanword from English "bug").','{}'),
  ('サーバー','saba-','Server','it','easy','translation','ja','「サーバー」= server; provides services to clients.','{}'),
  ('データベース','deeta besu','Database','it','easy','translation','ja','「データベース」= database (loanword from English).','{}'),
  ('ネットワーク','nettowa-ku','Network','it','easy','translation','ja','「ネットワーク」= network.','{}'),
  ('ねこ','neko','Cat','vocabulary','easy','translation','ja','Basic vocabulary: ねこ = cat.','{}')
ON CONFLICT DO NOTHING;

-- MEDIUM: image-based vocabulary + contextual vocabulary
INSERT INTO vocabulary (japanese, romaji, english, category, difficulty, question_type, language, image_url, explanation, metadata)
VALUES
  ('りんご','ringo','Apple','vocabulary','medium','image','ja','🍎','Image clue + reading; りんご = apple.','{}'),
  ('いぬ','inu','Dog','vocabulary','medium','image','ja','🐶','Image clue + reading; いぬ = dog.','{}'),
  ('コーヒー','ko-hi-','Coffee','vocabulary','medium','image','ja','☕','Image clue + reading; コーヒー = coffee.','{}')
ON CONFLICT DO NOTHING;

-- HARD: sentence translation, contextual meaning, grammar, difficult distractors
INSERT INTO vocabulary (japanese, romaji, english, category, difficulty, question_type, language, context_sentence_jp, context_sentence_en, explanation, metadata)
VALUES
  ('会議は三時に始まります','kaigi wa san-ji ni hajimarimasu','The meeting starts at three.','business','hard','sentence','ja',
   '会議は三時に始まります。','The meeting starts at three.',
   '「始まります」= starts (intransitive). 「終わります」= ends. Choose the faithful translation; distractors flip start/end.','{}'),
  ('このコードを確認してください','kono koodo o kakunin shite kudasai','Please check this code.','it','hard','sentence','ja',
   'このコードを確認してください。','Please check this code.',
   '「確認してください」= please verify/check; て-form + ください request. Not "write/delete/run".','{}')
ON CONFLICT DO NOTHING;

-- Answer options (4 per question, exactly one is_correct). Re-runnable guard.
INSERT INTO question_options (vocabulary_id, option_text, is_correct, option_order)
SELECT v.id, x.option_text, x.is_correct, x.option_order
FROM vocabulary v
JOIN (VALUES
  ('バグ','Feature',false,0),('バグ','Bug',true,1),('バグ','Test',false,2),('バグ','Build',false,3),
  ('サーバー','Client',false,0),('サーバー','Router',false,1),('サーバー','Server',true,2),('サーバー','Database',false,3),
  ('データベース','Network',false,0),('データベース','Database',true,1),('データベース','Storage',false,2),('データベース','Cache',false,3),
  ('ネットワーク','Network',true,0),('ネットワーク','Internet',false,1),('ネットワーク','Firewall',false,2),('ネットワーク','Protocol',false,3),
  ('ねこ','Dog',false,0),('ねこ','Cat',true,1),('ねこ','Bird',false,2),('ねこ','Fish',false,3),
  ('りんご','みかん',false,0),('りんご','りんご',true,1),('りんご','ぶどう',false,2),('りんご','いちご',false,3),
  ('いぬ','ねこ',false,0),('いぬ','とり',false,1),('いぬ','いぬ',true,2),('いぬ','うま',false,3),
  ('コーヒー','みず',false,0),('コーヒー','おちゃ',false,1),('コーヒー','コーヒー',true,2),('コーヒー','ジュース',false,3),
  ('会議は三時に始まります','The meeting ends at three.',false,0),('会議は三時に始まります','The meeting starts at three.',true,1),('会議は三時に始まります','The meeting is at a hotel.',false,2),('会議は三時に始まります','There is no meeting today.',false,3),
  ('このコードを確認してください','Please write this code.',false,0),('このコードを確認してください','Please delete this code.',false,1),('このコードを確認してください','Please check this code.',true,2),('このコードを確認してください','Please run this code.',false,3)
) AS x(jp, option_text, is_correct, option_order) ON x.jp = v.japanese
WHERE NOT EXISTS (SELECT 1 FROM question_options qo WHERE qo.vocabulary_id = v.id);
