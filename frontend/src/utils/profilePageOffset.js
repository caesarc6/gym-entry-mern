/**
 * Top offset for profile pages. When a banner is present, sit it flush under
 * the web navbar (safe-area included). Native already reserves the tab header.
 */
export function profilePagePaddingTop({ isNative, hasBanner }) {
  if (isNative) return hasBanner ? 0 : 2;
  if (!hasBanner) return { base: "5.75rem", md: 24 };
  return {
    base: "calc(env(safe-area-inset-top, 0px) + 3.125rem)",
    md: "calc(env(safe-area-inset-top, 0px) + 3.375rem)",
    lg: "calc(env(safe-area-inset-top, 0px) + 3.625rem)",
  };
}
