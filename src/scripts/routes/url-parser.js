const UrlParser = {
  parseActiveUrl(){
    const url = window.location.hash.slice(1).toLowerCase() || '/';
    const [path, queryString] = url.split('?');
    const query = Object.fromEntries(new URLSearchParams(queryString));
    return { path, query };
  }
};
export default UrlParser;
