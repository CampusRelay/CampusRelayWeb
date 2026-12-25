export function passwordError(value: string): string {
  if (value.length < 6) return '密码至少需要 6 位。'
  if (!/^[A-Za-z0-9]+$/.test(value)) return '密码只能包含英文字母和数字。'
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return '密码必须同时包含英文字母和数字。'
  return ''
}
