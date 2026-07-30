import { useCallback, useEffect, useRef, useState } from "react";

import { apiMessage } from "../utils/helpers.js";

export default function useApiRequest(
  request,
  {
    initialData = null,
    errorMessage = "Unable to load data.",
    immediate = true,
    dependencyKey = "",
  } = {},
) {
  const requestRef = useRef(request);
  const initialDataRef = useRef(initialData);
  requestRef.current = request;
  initialDataRef.current = initialData;
  const controllerRef = useRef(null);
  const mountedRef = useRef(true);
  const [state, setState] = useState({
    data: initialData,
    loading: immediate,
    error: "",
  });

  const execute = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState((current) => ({ ...current, loading: true, error: "" }));

    try {
      const response = await requestRef.current(controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return null;
      setState({ data: response?.data, loading: false, error: "" });
      return response;
    } catch (error) {
      if (!mountedRef.current || controller.signal.aborted) return null;
      setState({
        data: initialDataRef.current,
        loading: false,
        error: apiMessage(error, errorMessage),
      });
      return null;
    }
  }, [errorMessage]);

  useEffect(() => {
    mountedRef.current = true;
    if (immediate) execute();
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort();
    };
  }, [dependencyKey, execute, immediate]);

  const setData = useCallback((data) => {
    setState((current) => ({ ...current, data }));
  }, []);

  return {
    ...state,
    execute,
    retry: execute,
    setData,
  };
}
