import { createAuthClient } from 'better-auth/react';
import { usernameClient } from 'better-auth/client/plugins';

const embedded = window.top !== window.self;
const key = 'greencom-preview-session';
export const previewToken = () => embedded ? sessionStorage.getItem(key) ?? '' : '';
export const capturePreview = ({ response }: {response: Response}) => {
  const token = response.headers.get('set-auth-token');
  if (embedded && token) sessionStorage.setItem(key, token);
};
export const clearPreview = () => sessionStorage.removeItem(key);
export const authClient = createAuthClient({
  plugins: [usernameClient()],
  fetchOptions: { auth: { type: 'Bearer', token: previewToken } },
});
