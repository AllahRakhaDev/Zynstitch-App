import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from './locales/en/common.json';
import enCustomers from './locales/en/customers.json';
import enDashboard from './locales/en/dashboard.json';
import enHome from './locales/en/home.json';
import enJobs from './locales/en/jobs.json';
import enMeasurements from './locales/en/measurements.json';
import enOrders from './locales/en/orders.json';
import enSidebar from './locales/en/sidebar.json';
import enUsers from './locales/en/users.json';

import urCommon from './locales/ur/common.json';
import urCustomers from './locales/ur/customers.json';
import urDashboard from './locales/ur/dashboard.json';
import urHome from './locales/ur/home.json';
import urJobs from './locales/ur/jobs.json';
import urMeasurements from './locales/ur/measurements.json';
import urOrders from './locales/ur/orders.json';
import urSidebar from './locales/ur/sidebar.json';
import urUsers from './locales/ur/users.json';

const resources = {
  en: {
    common: enCommon,
    customers: enCustomers,
    measurements: enMeasurements,
    sidebar: enSidebar,
    users: enUsers,
    orders: enOrders,
    jobs: enJobs,
    dashboard: enDashboard,
    home: enHome,
  },
  ur: {
    common: urCommon,
    customers: urCustomers,
    measurements: urMeasurements,
    sidebar: urSidebar,
    users: urUsers,
    orders: urOrders,
    jobs: urJobs,
    dashboard: urDashboard,
    home: urHome,
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
  supportedLngs: ['en', 'ur'],
  defaultNS: 'common',
  ns: ['common', 'customers', 'measurements', 'sidebar', 'users', 'orders', 'jobs', 'dashboard', 'home'],
  react: {
    useSuspense: false,
    bindI18n: 'languageChanged loaded',
  },
});

export default i18n;
