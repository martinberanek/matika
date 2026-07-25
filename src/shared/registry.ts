export interface ModuleMeta {
  id: string;
  title: string;
  description: string;
  icon: string;
  /** Relative to the dist/ root, e.g. 'modules/addition-subtraction-20/index.html'. */
  path: string;
}

export const MODULES: ModuleMeta[] = [
  {
    id: 'addition-subtraction-20',
    title: 'Sčítání a odčítání do 20',
    description: 'Procvič si sčítání a odčítání čísel v oboru do 20.',
    icon: '➕',
    path: 'modules/addition-subtraction-20/index.html',
  },
];
