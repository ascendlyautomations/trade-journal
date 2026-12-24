-- Rosewood, Evergreen, Mocha built-ins; retire Midnight / Slate / Graphite (legacy ids still accepted).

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
  v_saved jsonb;
  v_preset jsonb;
  v_preset_count int;
  v_active text;
  v_id text;
  v_name text;
  allowed_modes constant text[] := array[
    'dark', 'light', 'og',
    'rosewood', 'evergreen', 'mocha',
    'sandstone', 'custom',
  ];
  legacy_modes constant text[] := array[
    'midnight', 'slate', 'forest', 'graphite'
  ];
  allowed_presets constant text[] := array[
    'dark', 'light', 'og',
    'rosewood', 'evergreen', 'mocha',
    'sandstone'
  ];
  legacy_presets constant text[] := array[
    'midnight', 'slate', 'forest', 'graphite'
  ];
  allowed_token_keys constant text[] := array[
    'page', 'surface', 'accent', 'accentSecondary', 'text', 'textSecondary', 'border', 'positive', 'negative'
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
  if v_mode is null
     or not (
       v_mode = any (allowed_modes)
       or v_mode = any (legacy_modes)
     ) then
    raise exception 'web_appearance_preferences.mode is invalid';
  end if;

  if new.web_appearance_preferences -> 'custom' is null
     or jsonb_typeof(new.web_appearance_preferences -> 'custom') <> 'object' then
    raise exception 'web_appearance_preferences.custom is required';
  end if;

  v_base := new.web_appearance_preferences -> 'custom' ->> 'basePreset';
  if v_base is null
     or not (
       v_base = any (allowed_presets)
       or v_base = any (legacy_presets)
     ) then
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

  v_saved := new.web_appearance_preferences -> 'savedCustomPresets';
  if v_saved is not null then
    if jsonb_typeof(v_saved) <> 'array' then
      raise exception 'web_appearance_preferences.savedCustomPresets must be an array';
    end if;
    v_preset_count := jsonb_array_length(v_saved);
    if v_preset_count > 3 then
      raise exception 'web_appearance_preferences.savedCustomPresets allows at most 3 items';
    end if;
    for v_preset in select value from jsonb_array_elements(v_saved) loop
      v_id := v_preset ->> 'id';
      if v_id is null or v_id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$' then
        raise exception 'web_appearance_preferences.savedCustomPresets id is invalid';
      end if;
      v_name := btrim(v_preset ->> 'name');
      if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 40 then
        raise exception 'web_appearance_preferences.savedCustomPresets name is invalid';
      end if;
      v_base := v_preset ->> 'basePreset';
      if v_base is null
         or not (
           v_base = any (allowed_presets)
           or v_base = any (legacy_presets)
         ) then
        raise exception 'web_appearance_preferences.savedCustomPresets.basePreset is invalid';
      end if;
      v_tokens := v_preset -> 'tokens';
      if v_tokens is null or jsonb_typeof(v_tokens) <> 'object' then
        raise exception 'web_appearance_preferences.savedCustomPresets tokens is required';
      end if;
      for v_key in select unnest(allowed_token_keys) loop
        v_hex := v_tokens ->> v_key;
        if v_hex is null or v_hex !~ '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$' then
          raise exception 'web_appearance_preferences.savedCustomPresets.tokens.% invalid', v_key;
        end if;
      end loop;
    end loop;
  end if;

  v_active := new.web_appearance_preferences ->> 'activeSavedPresetId';
  if v_active is not null and v_active <> '' then
    if v_active !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$' then
      raise exception 'web_appearance_preferences.activeSavedPresetId is invalid';
    end if;
    if v_saved is null
       or not exists (
         select 1 from jsonb_array_elements(v_saved) elem
         where elem ->> 'id' = v_active
       ) then
      raise exception 'web_appearance_preferences.activeSavedPresetId must reference a saved preset';
    end if;
  end if;

  return new;
end;
$$;

comment on function public.profiles_validate_web_appearance_preferences() is
  'Allowlists web appearance JSON (built-ins + legacy modes, 9 palette keys, savedCustomPresets).';