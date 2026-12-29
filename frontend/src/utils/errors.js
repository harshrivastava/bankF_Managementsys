export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.code === 'ERR_NETWORK') {
    return 'Unable to reach the server. Check that the backend is running and try again.';
  }
  return error?.response?.data?.message || error?.message || fallback;
}

/** Map API validation errors ({field, message}) to a { field: message } object. */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  const result = {};
  for (const item of list) {
    if (item?.field && !result[item.field]) {
      result[item.field] = item.message;
    }
  }
  return result;
}

export function isValidationError(error) {
  return error?.response?.status === 422 || error?.response?.status === 400;
}
