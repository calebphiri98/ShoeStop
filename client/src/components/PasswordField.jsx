import React, { useState } from 'react';
export default function PasswordField({ id = 'password', value, onChange, autoComplete = 'current-password', minLength, disabled }) {
  const [visible, setVisible] = useState(false);
  return <div className="relative">
    <input id={id} name="password" className="w-full border border-gray-300 rounded-sm px-3 py-3 pr-12 focus:outline-none focus:border-black focus:ring-1 focus:ring-black" type={visible ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} minLength={minLength} maxLength={72} required disabled={disabled} placeholder="Enter password" />
    <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => setVisible(v => !v)} className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 grid place-items-center text-gray-600 hover:text-black focus-visible:outline-2 focus-visible:outline-black">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{visible && <path d="M3 3l18 18" strokeWidth="2"/>}</svg>
    </button>
  </div>;
}
