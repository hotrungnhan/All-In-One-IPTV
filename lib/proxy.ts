export function proxyBase(input: string) {
  const value = input.trim();
  if (!value || /[\s\\]/u.test(value)) throw new TypeError('Nhập URL hoặc địa chỉ udpxy hợp lệ.');
  const explicitScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value);
  const url = new URL(explicitScheme ? value : 'http://' + value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new TypeError('Dùng địa chỉ HTTP hoặc HTTPS, có thể kèm cổng và đường dẫn.');
  }
  if (!explicitScheme && !/:\d+$/.test(value.split('/')[0])) url.port = '4022';
  return url.origin + url.pathname.replace(/\/+$/, '');
}
