-- Create demo specialist
INSERT INTO users (username, email, password_hash, role_id, status) 
VALUES ('pims.specialist', 'specialist@pims.gov.pk', '$2a$12$X9VUwuyf5feQFJJ4285F3uQdWJ8hA85X1cNpaE4maNH63qy0JsEGS', '2d9d1c8d-6417-45c9-9c02-74677f52e45c', 'active')
ON CONFLICT (username) DO NOTHING;

-- Map to staff profile
INSERT INTO staff_profiles (user_id, full_name, designation, facility_id) 
SELECT id, 'Dr. Specialist PIMS', 'Consultant Cardiologist', '3f3c60bd-f16a-446f-9083-d0aaf1a6bacc' 
FROM users WHERE username = 'pims.specialist'
ON CONFLICT (user_id) DO NOTHING;
