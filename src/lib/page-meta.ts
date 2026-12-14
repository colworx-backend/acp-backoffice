export function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/health")) return "Health";
  if (pathname.startsWith("/logs")) return "Logs";
  if (pathname.startsWith("/support")) return "Support assist";
  if (pathname.startsWith("/activity")) return "Activity";
  return "Backoffice";
}

export function getPageSubtitle(pathname: string): string {
  if (pathname.startsWith("/health")) {
    return "Hosts, SSL, integrations, and jobs across the ACPlus estate.";
  }
  if (pathname.startsWith("/logs")) {
    return "Crash, curl outbound, and login sessions from DB — with filters & paging.";
  }
  if (pathname.startsWith("/support")) {
    return "Paste a ticket, route the platform, draft a customer-ready reply.";
  }
  if (pathname.startsWith("/activity")) {
    return "Live operational activity across CMS, Facility Portal, ACPlus app, and ATA.";
  }
  return "Private delivery ops dashboard.";
}
