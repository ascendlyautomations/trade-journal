-- One approval notification per application (sender_id = application id).

create unique index if not exists notifications_affiliate_application_approved_uidx
  on public.notifications (user_id, sender_id)
  where type = 'affiliate_application_approved';