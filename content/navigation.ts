export type SiteNavigationItem = {
  id: string;
  label: string;
  href?: string;
};


/** Shared by the homepage menu, subpage menus and footer. */
export const SITE_NAV_ITEMS = [
  { id: "experience", label: "示例流程", href: "/#latest" },
  { id: "projects", label: "作品与实验", href: "/#projects" },
  { id: "about", label: "关于此人", href: "/#about-profile" },
  { id: "contact", label: "联系我", href: "/#contact" },
] as const satisfies readonly SiteNavigationItem[];
