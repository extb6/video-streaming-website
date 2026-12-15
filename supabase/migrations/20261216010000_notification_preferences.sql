BEGIN;

CREATE TABLE IF NOT EXISTS public.video_notification_templates (
  event_key varchar(64) PRIMARY KEY,
  label varchar(120) NOT NULL,
  in_app_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  title_template varchar(120) NOT NULL,
  body_template varchar(2000) NOT NULL,
  email_subject_template varchar(200) NOT NULL,
  email_body_template text NOT NULL,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.video_notification_templates
  (event_key, label, in_app_enabled, email_enabled, title_template, body_template, email_subject_template, email_body_template)
VALUES
  ('account_created', 'Welcome / account created', true, false, 'Welcome to cursory.click', 'Your account is ready. Start exploring stories and creators.', 'Welcome to cursory.click', 'Hi {{name}},\n\nYour cursory.click account is ready. Start exploring stories and creators.'),
  ('kyc_approved', 'Identity verification approved', true, true, 'Identity verification approved', 'Your identity verification is complete. You can continue setting up your publisher profile.', 'Your identity verification was approved', 'Hi {{name}},\n\nYour identity verification is complete. You can continue setting up your publisher profile.'),
  ('kyc_rejected', 'Identity verification declined', true, true, 'Identity verification update', 'Your identity verification was not approved. {{detail}}', 'An update on your identity verification', 'Hi {{name}},\n\nYour identity verification was not approved. {{detail}}'),
  ('publisher_request_received', 'Publisher request received', true, true, 'Publisher request received', 'We received your request to publish on cursory.click.', 'We received your publisher request', 'Hi {{name}},\n\nWe received your publisher request and will let you know when it has been reviewed.'),
  ('publisher_approved', 'Publisher application approved', true, true, 'You can now publish stories', 'Your publisher application was approved. You can now share your videos on cursory.click.', 'Your publisher application was approved', 'Hi {{name}},\n\nYour publisher application was approved. You can now share videos on cursory.click.'),
  ('publisher_rejected', 'Publisher application declined', true, true, 'Publisher application update', 'Your publisher application was not approved. {{detail}}', 'An update on your publisher application', 'Hi {{name}},\n\nYour publisher application was not approved. {{detail}}'),
  ('payment_approved', 'Premium payment approved', true, true, 'Premium is active', 'Your {{plan}} plan is active for {{period}}.', 'Your Premium payment was verified', 'Hi {{name}},\n\nYour {{plan}} plan is active for {{period}}.'),
  ('payment_rejected', 'Premium payment declined', true, true, 'Premium payment update', 'Your payment request was declined. {{detail}}', 'An update on your Premium payment', 'Hi {{name}},\n\nYour payment request was declined. {{detail}}'),
  ('wallet_adjusted', 'Wallet balance adjusted', true, true, 'Wallet balance updated', '{{amount}} was {{direction}} your account balance. {{detail}}', 'Your wallet balance was updated', 'Hi {{name}},\n\n{{amount}} was {{direction}} your account balance. {{detail}}'),
  ('premium_access_changed', 'Premium access changed', true, true, 'Premium access updated', '{{detail}}', 'Your Premium access was updated', 'Hi {{name}},\n\n{{detail}}'),
  ('video_published', 'Video published', true, false, 'Your story is live', '{{title}} is now published on cursory.click.', 'Your story is live on cursory.click', 'Hi {{name}},\n\n{{title}} is now published on cursory.click.')
ON CONFLICT (event_key) DO NOTHING;

UPDATE public.video_site_settings
SET project_name = 'cursory.click', tagline = 'Stories worth watching'
WHERE id = 1 AND project_name = 'Frame';

UPDATE public.video_payment_settings
SET plan_name = 'cursory.click Premium'
WHERE id = 1 AND plan_name = 'Frame Premium';

COMMIT;
