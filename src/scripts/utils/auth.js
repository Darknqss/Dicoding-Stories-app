const KEY = 'ds_token';
export const auth = {
  get token(){ return localStorage.getItem(KEY); },
  set token(v){ v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); },
  isLoggedIn(){ return !!localStorage.getItem(KEY); },
  logout(){ localStorage.removeItem(KEY); }
};
