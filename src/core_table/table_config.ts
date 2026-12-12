import { MYTABLE } from './table_meta_data';

export { MYTABLE };
export * from './table_delete_plan';

// Models
export type ModelName = Extract<keyof typeof MYTABLE, string>;
export type OrderByEntry = {
  readonly field: string;
  readonly priority: number;
  readonly direction: 'asc' | 'desc';
};
export type FileKeyMeta = {
  readonly key_field: string;
  readonly provider_field: string;
};
export type UpdateJoinMeta = {
  readonly table_name: string;
  readonly suffix: string;
};
export type TableMeta = {
  readonly primary_key: string;
  readonly fields_list: readonly string[];
  readonly find_ignore_fields: readonly string[];
  readonly search_list: readonly string[];
  readonly parents_list: readonly string[];
  readonly child_list: readonly string[];
  readonly date_fields: readonly string[];
  readonly date_time_fields: readonly string[];
  readonly time_fields: readonly string[];
  readonly order_by: readonly OrderByEntry[];
  readonly file_keys: readonly FileKeyMeta[];
  readonly join_fields: readonly string[];
  readonly join_details: Readonly<Record<string, readonly string[]>>;
  readonly update_joins: readonly UpdateJoinMeta[];
};
export type DeletePlanAction = 'delete' | 'restrict' | 'detach';
export type DeleteAction = DeletePlanAction;
export type DeleteResetValue =
  | null
  | boolean
  | number
  | string
  | readonly DeleteResetValue[]
  | { readonly [key: string]: DeleteResetValue };
export type DeletePlanNode = {
  readonly action: DeletePlanAction;
  readonly child_model: ModelName;
  readonly child_key: string;
  readonly reference_key: string;
  readonly detach_data?: Readonly<Record<string, DeleteResetValue>>;
  readonly children?: DeletePlan;
};
export type DeletePlan = Readonly<Record<string, DeletePlanNode>>;
export type DefinedDeletePlan<M extends ModelName = ModelName> = {
  readonly model: M;
  readonly primary_key: string;
  readonly file_keys: readonly FileKeyMeta[];
  readonly plan: DeletePlan;
};

// Table Methods
export const getTableMeta = (model: ModelName): TableMeta => {
  if (!Object.prototype.hasOwnProperty.call(MYTABLE, model))
    throw new Error('Unknown table: ' + model);
  return MYTABLE[model];
};
export const getRelationModel = (relation_name: string): ModelName => {
  if (!/^[PC]_[A-Z][A-Za-z0-9]*(?:_[A-Z][A-Za-z0-9]*)?$/.test(relation_name))
    throw new Error('Invalid relation name: ' + relation_name);
  const model = relation_name.split('_')[1];
  if (!Object.prototype.hasOwnProperty.call(MYTABLE, model))
    throw new Error('Unknown relation target: ' + model);
  return model as ModelName;
};
export const buildListMap = <K extends keyof TableMeta>(
  key: K,
): Readonly<Record<ModelName, TableMeta[K]>> =>
  Object.fromEntries(
    (Object.keys(MYTABLE) as ModelName[]).map((model) => [
      model,
      getTableMeta(model)[key],
    ]),
  ) as Record<ModelName, TableMeta[K]>;

// Delete Plan Methods
export const defineDeletePlan = <M extends ModelName>(
  model: M,
  plan: DeletePlan,
): DefinedDeletePlan<M> => {
  const meta = getTableMeta(model);
  return {
    model,
    primary_key: meta.primary_key,
    file_keys: meta.file_keys,
    plan,
  };
};
export const getDeletePlan = <M extends ModelName>(
  model: M,
  plans: Readonly<Record<ModelName, DefinedDeletePlan>>,
): DefinedDeletePlan => {
  if (!Object.prototype.hasOwnProperty.call(plans, model))
    throw new Error('Unknown delete plan: ' + model);
  return plans[model];
};

// List Maps
export const TABLE_SEARCH_LIST = buildListMap('search_list');
export const TABLE_PARENTS_LIST = buildListMap('parents_list');
export const TABLE_CHILDS_LIST = buildListMap('child_list');
export const TABLE_DATE_FIELDS = buildListMap('date_fields');
export const TABLE_DATE_TIME_FIELDS = buildListMap('date_time_fields');
export const TABLE_TIME_FIELDS = buildListMap('time_fields');
