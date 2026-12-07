import 'server-only';

export * from './service.ts';
export { SETTING_KEYS, keysInGroup, isSettingKey, type SettingKey, type SettingGroup, type SettingsValues } from './keys.ts';
export * as settingsSchemas from './schemas.ts';

export const SETTINGS_TAG = 'settings';
