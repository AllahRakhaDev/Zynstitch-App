import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type AppMenuItem = {
  label: string;
  href: '/measurements' | '/jobs' | '/profile';
  icon: IconName;
};

export type AppMenuActionItem = {
  label: string;
  action: 'logout' | 'toggleLanguage';
  icon: IconName;
};

export type AppMenuUnion = AppMenuItem | AppMenuActionItem;

const USER_MENU_LABELS = new Set(['Profile', 'Language', 'Logout']);

export function getMenuItemLabelKey(label: string) {
  if (USER_MENU_LABELS.has(label)) {
    return `sidebarUserMenu.${label.toLowerCase()}`;
  }
  return `sidebar.${label}`;
}

export const BOTTOM_TABS = [
  { label: 'Dashboard', href: '/', icon: 'view-dashboard-outline' },
  { label: 'Customers', href: '/customers', icon: 'account-group' },
  { label: 'Orders', href: '/orders', icon: 'package-variant' },
  { label: 'More', href: '/more', icon: 'menu' },
] as const satisfies readonly { label: string; href: string; icon: IconName }[];

export const MORE_MENU_SECTIONS: readonly {
  title: string;
  items: readonly AppMenuUnion[];
}[] = [
  {
    title: 'Main navigation',
    items: [
      { label: 'Measurements', href: '/measurements', icon: 'ruler' },
      { label: 'Jobs', href: '/jobs', icon: 'briefcase' },
    ],
  },
  {
    title: 'Account',
    items: [
      { label: 'Profile', href: '/profile', icon: 'account-circle-outline' },
      { label: 'Language', action: 'toggleLanguage', icon: 'translate' },
      { label: 'Logout', action: 'logout', icon: 'logout' },
    ],
  },
];

export function getMoreMenuSections() {
  return MORE_MENU_SECTIONS.filter((section) => section.items.length > 0);
}
