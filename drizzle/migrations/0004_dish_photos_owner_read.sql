DROP POLICY IF EXISTS "dish photos public read" ON storage.objects;
CREATE POLICY "dish photos owner read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'dish-photos' AND (storage.foldername(name))[1] = auth.uid()::text);