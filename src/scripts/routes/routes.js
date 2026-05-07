import HomePage from '../pages/home/home-page.js';
import AddPage from '../pages/add/add-page.js';
import LoginPage from '../pages/auth/login-page.js';
import RegisterPage from '../pages/auth/register-page.js';
import AboutPage from '../pages/about/about-page.js';

const routes = {
  '/': HomePage,
  '/add': AddPage,
  '/login': LoginPage,
  '/register': RegisterPage,
  '/about': AboutPage
};
export default routes;
