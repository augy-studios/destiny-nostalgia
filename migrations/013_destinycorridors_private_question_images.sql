-- Destiny Corridors Trivia: question images become private.
--
-- Pictures uploaded with questions are now only ever read by the API
-- (GET /api/image?id=<question id>), which checks who may see each one and
-- reads the file with the service key. Nothing loads them from the bucket's
-- public address any more, so the bucket stops being public: an old public
-- address stops working, and only the API can read the files.
--
-- Safe to run again.

update storage.buckets
set public = false
where id = 'destinycorridors-questions';
