import { api } from '../../data/api.js';
export default class HomePresenter{
  constructor(view){ this.view=view; }
  async load({ withLocation=false, filterText='' }={}){
    this.view.setLoading(true);
    try{
      const res = await api.stories({ page:1, size:30, location: withLocation?1:0 });
      let items = res.listStory || [];
      if(filterText){
        const f = filterText.toLowerCase();
        items = items.filter(s=> (s.name||'').toLowerCase().includes(f) || (s.description||'').toLowerCase().includes(f));
      }
      this.view.renderList(items);
      this.view.renderMap(items);
      this.view.setLoading(false);
    }catch(err){
      this.view.showError(err.data?.message || err.message);
      this.view.setLoading(false);
    }
  }
}
