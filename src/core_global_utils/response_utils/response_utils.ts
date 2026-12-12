// Create/Update Base Response
export class CUBR<T = any> {
  status: boolean;
  message: string;
  error: string;
  data: T;
  id: string;

  constructor(
    status: boolean,
    message: string,
    error: string = '',
    data: T = {} as T,
    id: string = '',
  ) {
    this.status = status;
    this.message = message;
    this.error = error;
    this.data = data;
    this.id = id;
  }
}

export const successCUBR = (
  id: string,
  name: string,
  data: any = {},
  insert_id: string = '',
  return_data: boolean = false,
): CUBR =>
  new CUBR(
    true,
    `${name} ${id ? 'updated' : 'created'} successfully.`,
    '',
    return_data ? data : {},
    insert_id || id,
  );

export const successCustomCUBR = (
  message: string = '',
  data: any = {},
  id: string = '',
): CUBR => new CUBR(true, message, '', data, id);

export const errorCUBR = (id: string, name: string, error: string = ''): CUBR =>
  new CUBR(false, `${name} ${id ? 'update' : 'create'} failed.`, error, {}, id);

export const errorCustomCUBR = (
  message: string = '',
  error: string = '',
  id: string = '',
): CUBR => new CUBR(false, message, error, {}, id);

export const notFoundCUBR = (name: string, id: string = ''): CUBR =>
  new CUBR(false, `${name} not found.`, '', {}, id);

// Find Base Response
export class PAGE_DATA {
  total_count: number;
  page_count: number;
  next_page: boolean;
  page_index: number;

  constructor(
    total_count: number = 0,
    page_count: number = 0,
    next_page: boolean = false,
    page_index: number = 0,
  ) {
    this.total_count = total_count;
    this.page_count = page_count;
    this.next_page = next_page;
    this.page_index = page_index;
  }
}

export class FBR<T = any[]> {
  status: boolean;
  message: string;
  page_data: PAGE_DATA;
  data: T;
  error: string;
  summary_data?: any;

  constructor(
    status: boolean,
    message: string,
    page_data: PAGE_DATA = new PAGE_DATA(),
    data: T = [] as T,
    error: string = '',
  ) {
    this.status = status;
    this.message = message;
    this.page_data = page_data;
    this.data = data;
    this.error = error;
  }
}

const count_value = (value: number): number =>
  Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

export const pageFBR = <T = any>(
  totalCount: number = 0,
  take: number = 0,
  skip: number = 0,
  page_index: number = 0,
  data: T[] = [],
): FBR<T[]> => {
  const rows = Array.isArray(data) ? data : [];
  const total_count = count_value(totalCount);
  const page_size = count_value(take);
  const offset = count_value(skip);
  const page_data = new PAGE_DATA(
    total_count,
    rows.length,
    rows.length > 0 && page_size > 0 && offset + page_size < total_count,
    count_value(page_index),
  );
  return new FBR(
    rows.length > 0,
    rows.length > 0 ? 'Data found.' : 'Data not found.',
    page_data,
    rows,
  );
};

export const simpleFBR = <T = any>(data: T[] = []): FBR<T[]> => {
  const rows = Array.isArray(data) ? data : [];
  return new FBR(
    rows.length > 0,
    rows.length > 0 ? 'Data found.' : 'Data not found.',
    new PAGE_DATA(rows.length, rows.length, false, 0),
    rows,
  );
};

export const simpleCustomFBR = <T = any>(
  status: boolean,
  message: string,
  data: T = {} as T,
  error: string = '',
): FBR<T> => new FBR(status, message, new PAGE_DATA(), data, error);

export const errorFBR = (
  error: string = '',
  message: string = 'Data retrieval failed.',
): FBR => new FBR(false, message, new PAGE_DATA(), [], error);

export const notFoundFBR = (name: string): FBR =>
  new FBR(false, `${name} not found.`, new PAGE_DATA(), []);

export const customFBR = <T = any>(
  totalCount: number = 0,
  take: number = 0,
  skip: number = 0,
  page_index: number = 0,
  data: T[] = [],
  summary_data: any = {},
): FBR<T[]> => {
  const response = pageFBR(totalCount, take, skip, page_index, data);
  response.summary_data = summary_data;
  return response;
};

// Delete Base Response
export class DBR {
  status: boolean;
  message: string;
  error: string;

  constructor(status: boolean, message: string, error: string = '') {
    this.status = status;
    this.message = message;
    this.error = error;
  }
}

export const successDBR = (name: string): DBR =>
  new DBR(true, `${name} deleted successfully.`);

export const notFoundDBR = (name: string): DBR =>
  new DBR(false, `${name} not found.`);

export const errorDBR = (name: string, error: string = ''): DBR =>
  new DBR(false, `${name} delete failed.`, error);

export const customDBR = (
  status: boolean,
  message: string = '',
  error: string = '',
): DBR => new DBR(status, message, error);

// Simple Base Response
export class SBR {
  status: boolean;
  message: string;

  constructor(status: boolean, message: string = '') {
    this.status = status;
    this.message = message;
  }
}

export const simpleBR = (status: boolean, message: string = ''): SBR =>
  new SBR(status, message);

export const successSBR = (message: string = ''): SBR => new SBR(true, message);

export const errorSBR = (message: string = ''): SBR => new SBR(false, message);

// Custom Base Response
export class CBR<T = any> {
  status: boolean;
  message: string;
  error: string;
  data: T;

  constructor(
    status: boolean,
    message: string = '',
    error: string = '',
    data: T = {} as T,
  ) {
    this.status = status;
    this.message = message;
    this.error = error;
    this.data = data;
  }
}

export const customCBR = <T = any>(
  status: boolean,
  message: string = '',
  data: T = {} as T,
  error: string = '',
): CBR<T> => new CBR(status, message, error, data);

export const successCBR = <T = any>(
  message: string = '',
  data: T = {} as T,
): CBR<T> => new CBR(true, message, '', data);

export const errorCBR = <T = any>(
  message: string = '',
  error: string = '',
  data: T = {} as T,
): CBR<T> => new CBR(false, message, error, data);

export const notFoundCBR = (name: string): CBR =>
  new CBR(false, `${name} not found.`);
