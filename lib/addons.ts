// Single source of truth for add-on pricing.
//
// These are app-side upsells, not Shopify catalog items, so they are defined
// once here and shared by every screen. Previously product details and the cart
// each had their own list with conflicting prices.

export type AddOnDef = {
  id: string;
  name: string;
  price: number;
  icon: string;
  image: string;
};

export const ADD_ONS: AddOnDef[] = [
  {
    id: '1',
    name: 'Glass Vase',
    price: 15,
    icon: 'local-bar',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCPKV8Ic4UnGWGnD7_Z9L1S0JTqpZoAPxErBTPZZoBEizG6Oz3SDrOsh74l9zn7nt0i4U4LHaEWvoOn3ViouwrPWeHDxhuJoPW7DUn9gIwhUXPGmJnlXwO8vU_G9Zqxpmw_JKOIiW1OYLU6_Y2clAOcLwp-EzgnEqxn0t-87D5u42FIs_8TaETt3SH3knz-wdeEBAaR17MgeUPKOYcklnNHcZr2WScfzl-qzSZ4N_CsNj-b8RcuhEDuW414_8wI1HOEhbkvdPzO9xU',
  },
  {
    id: '2',
    name: 'Greeting Card',
    price: 5,
    icon: 'note',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDCHFAc1CHYGba56WpCcHCMdI3Pb4QgZtVzVqE7PRuiaPdZMUdivdHwcI0rKpGVaPR7-8vQA0-xDH2j6oaqS0e3sKbVajNSFHeqePpwbr5QGb-b0sfbUGC_aRhkb89avdm9BFUgUm535dcyCdlejtCE3xX1hVM-0VwsPtgw--KkAye5rv3JULpyJw5kTIxjCAlYJ5qXvHkBmoRo2sMmOHDJJlUM7wnUndSC64GNogT5hVnIr5m0VQFYRmJkv7dBjlkyRjBEMLoX4cs',
  },
  {
    id: '3',
    name: 'Truffles',
    price: 12,
    icon: 'card-giftcard',
    image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAAqsojxH9f8m9xbENmKd6egsBW0wQ64EVxjR5rnS8nuSyuuZzFLaDHQgN_KjCb0_xnwXyjyuDjw0Rl5iUmMzOvhS32n_T9ya7S4GATHKl79IbvqcNQtOWuc-_L6MRuz8tygbPMxuDFIZPPVzJFkvILPlxjMcbnED0S_HgqJrJDnrt4IlDEsqV3eQtT8UvNWj_hWAVvABIPy95xxLB-QXyjhF9mhX80GmR8CjD0fFcmEYNJXMg6E93yAQDRa6gStMgDfXolmx-_MBs',
  },
];
