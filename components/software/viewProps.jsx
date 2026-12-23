import { Children, Fragment, cloneElement, isValidElement } from "react";

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };

export function asText(value) {
  return String(value ?? "");
}

export function staffText(value) {
  return typeof value === "string"
    ? value.replace(/&(amp|lt|gt|quot|#39);/g, (_, entity) => entities[entity])
    : value;
}

export function staffChild(value) {
  return Array.isArray(value) ? staffList(value) : staffText(value);
}

export function staffList(items) {
  const children = [];
  function append(values, prefix = "") {
    values.forEach((child, index) => {
      const position = prefix + index;
      if (Array.isArray(child)) append(child, position + ".");
      else if (isValidElement(child)) {
        const key = prefix
          ? position + ":" + (child.key ?? "")
          : (child.key ?? position);
        children.push(child.key === key ? child : cloneElement(child, { key }));
      } else if (child != null && typeof child !== "boolean" && child !== "") {
        children.push(child);
      }
    });
  }
  append(items);
  return children.length ? children : "";
}

const attributeNames = {
  autocomplete: "autoComplete",
  checked: "defaultChecked",
  class: "className",
  for: "htmlFor",
  inputmode: "inputMode",
  maxlength: "maxLength",
  minlength: "minLength",
  readonly: "readOnly",
  selected: "data-staff-selected",
  tabindex: "tabIndex",
};
const booleans = new Set([
  "checked",
  "disabled",
  "hidden",
  "multiple",
  "open",
  "readonly",
  "required",
]);
const fieldAttributes = new Set([
  ...booleans,
  "accept",
  "autocomplete",
  "class",
  "for",
  "id",
  "inputmode",
  "max",
  "maxlength",
  "min",
  "minlength",
  "name",
  "pattern",
  "placeholder",
  "selected",
  "step",
  "tabindex",
  "title",
  "type",
]);

export function staffAttributes(attributes = "") {
  const props = {};
  for (const [
    _,
    name,
    doubleQuoted,
    singleQuoted,
    unquoted,
  ] of attributes.matchAll(
    /([a-z][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/gi,
  )) {
    if (!fieldAttributes.has(name) && !/^(?:aria|data)-[\w-]+$/.test(name))
      continue;
    props[attributeNames[name] || name] = booleans.has(name)
      ? true
      : staffText(doubleQuoted ?? singleQuoted ?? unquoted ?? "");
  }
  return props;
}

export function staffStyle(value) {
  const styles = {};
  for (const declaration of value.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 0) continue;
    const name = declaration.slice(0, separator).trim();
    const cssName = name.startsWith("--")
      ? name
      : name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    styles[cssName] = declaration.slice(separator + 1).trim();
  }
  return styles;
}

function optionsFrom(children) {
  return (staffList([children]) || []).flatMap((child) =>
    isValidElement(child) && child.type === Fragment
      ? optionsFrom(child.props.children)
      : child,
  );
}

export function StaffSelect({ children, ...props }) {
  const options = optionsFrom(children);
  const selected = options.find(
    (option) => option?.props?.["data-staff-selected"] != null,
  );
  const defaultValue = selected?.props.value ?? selected?.props.children;
  return (
    <select {...props} defaultValue={defaultValue}>
      {options.map((option) =>
        isValidElement(option)
          ? cloneElement(option, { "data-staff-selected": undefined })
          : option,
      )}
    </select>
  );
}

export function replaceOptions(select, children) {
  const options = optionsFrom(children)
    .filter((option) => option?.type === "option")
    .map(({ props }) => {
      const selected = props["data-staff-selected"] != null;
      const text = Children.toArray(props.children).join("");
      const option = new Option(text, props.value ?? text, selected, selected);
      option.disabled = Boolean(props.disabled);
      return option;
    });
  select.replaceChildren(...options);
  const selected = options.find((option) => option.defaultSelected);
  if (selected) select.value = selected.value;
}
