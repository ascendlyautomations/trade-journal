-- Roll back saved custom preset validation (restore prior trigger from 20261218120000).

create or replace function public.profiles_validate_web_appearance_preferences()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_mode text;
  v_version int;
  v_base text;
  v_tokens jsonb;
  v_key text;
  v_hex text;
  allowed_modes constant text[] := array['dark', 'light', 'og', 'custom'];
  allowed_presets constant text[] := array['dark', 'light', 'og'];
  allowed_token_keys constant text[] := array[
    'page', 'surface', 'accent', 'text', 'textSecondary', 'border', 'positive', 'negative'
  ];
begin
  if new.web_appearance_preferences is null then
    return new;
  end if;

  if jsonb_typeof(new.web_appearance_preferences) <> 'object' then
    raise exception 'web_appearance_preferences must be a JSON object';
  end if;

  v_version := (new.web_appearance_preferences ->> 'version')::int;
  if v_version is distinct from 1 then
    raise exception 'web_appearance_preferences.version must be 1';
  end if;

  v_mode := new.web_appearance_preferences ->> 'mode';
  if v_mode is null or not (v_mode = any (allowed_modes)) then
    raise exception 'web_appearance_preferences.mode is invalid';
  end if;

  if new.web_appearance_preferences -> 'custom' is null
     or jsonb_typeof(new.web_appearance_preferences -> 'custom') <> 'object' then
    raise exception 'web_appearance_preferences.custom is required';
  end if;

  v_base := new.web_appearance_preferences -> 'custom' ->> 'basePreset';
  if v_base is null or not (v_base = any (allowed_presets)) then
    raise exception 'web_appearance_preferences.custom.basePreset is invalid';
  end if;

  v_tokens := new.web_appearance_preferences -> 'custom' -> 'tokens';
  if v_tokens is null or jsonb_typeof(v_tokens) <> 'object' then
    raise exception 'web_appearance_preferences.custom.tokens is required';
  end if;

  for v_key in select unnest(allowed_token_keys) loop
    v_hex := v_tokens ->> v_key;
    if v_hex is null then
      raise exception 'web_appearance_preferences.custom.tokens missing %', v_key;
    end if;
    if v_hex !~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$' then
      raise exception 'web_appearance_preferences.custom.tokens.% must be hex', v_key;
    end if;
  end loop;

  return new;
end;
$$;