ALTER TABLE public.kitchens ADD COLUMN image_url text;
ALTER TABLE public.dishes ADD COLUMN image_url text;
CREATE POLICY "dish photos public read" ON storage.objects FOR SELECT USING (bucket_id = 'dish-photos');
CREATE POLICY "dish photos auth upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'dish-photos' AND (storage.foldername(name))[1] = auth.uid()::text);