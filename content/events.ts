export type ShowEvent = {
  id: string;
  date: string;
  venue: string;
  city: string;
  region?: string;
  country: string;
  type: string;
  href?: string;
};

export const events: readonly ShowEvent[] = [];
