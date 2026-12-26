const plotPrefix = "PLOT_MANAGEMENT:";

function plotDetails(record) {
  const fallback = {
    entity: "plot", project: record.contact || "", block: record.reference || "",
    number: record.title, status: record.status,
  };
  if (!record.notes?.startsWith(plotPrefix)) return fallback;
  try {
    return { ...fallback, ...JSON.parse(record.notes.slice(plotPrefix.length)) };
  } catch {
    return fallback;
  }
}

function preparePlotInventory(entries, records, maxEntries = 101) {
  if (!Array.isArray(entries) || !entries.length || entries.length > maxEntries ||
    entries.filter(entry => entry?.entity === "plot").length > 100)
    return { error: "Submit up to 100 plots at a time." };
  const inventory = records
    .filter(record => record.module === "plot-management")
    .map(record => ({ record, details: plotDetails(record) }));
  const changes = [];

  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      return { error: "Enter valid plot inventory details." };
    const { id, ...details } = entry;
    const { entity } = details;
    if (!["project", "block", "plot"].includes(entity))
      return { error: "Unknown plot inventory type." };

    const titleKey = entity === "plot" ? "number" : "name";
    const title = String(details[titleKey] ?? "").trim();
    if (!title || title.length > 140)
      return { error: "Enter a name or plot number of up to 140 characters." };
    details[titleKey] = title;
    if (entity !== "project") details.project = String(details.project ?? "").trim();
    if (entity === "plot") details.block = String(details.block ?? "").trim();

    const index = id ? inventory.findIndex(item => item.record?.id === id) : -1;
    const existing = inventory[index];
    if (id && (!existing || existing.details.entity !== entity))
      return { status: 404, error: "Plot inventory record not found." };

    if (entity !== "project" && !inventory.some(({ details: item, record }) =>
      item.entity === "project" && (item.name || record?.title) === details.project
    )) return { error: "Select a saved project." };
    if (entity === "plot" && details.block && !inventory.some(({ details: item, record }) =>
      item.entity === "block" && item.project === details.project && (item.name || record?.title) === details.block
    )) return { error: "Select a block in the chosen project." };

    const old = existing?.details;
    const oldName = old?.name || existing?.record.title;
    if (old && entity === "project" && oldName !== title &&
      inventory.some(({ details: item }) => item.project === oldName))
      return { status: 409, error: "This project has blocks or plots. Keep its name to preserve their links." };
    if (old && entity === "block" && (oldName !== title || old.project !== details.project) &&
      inventory.some(({ details: item }) => item.entity === "plot" && item.project === old.project && item.block === oldName))
      return { status: 409, error: "This block has plots. Keep its project and name to preserve their links." };
    if (old && entity === "plot") {
      details.registrationId = old.registrationId;
      details.commissionSource = old.commissionSource;
    }

    const duplicate = inventory.some(({ details: item, record }, position) =>
      position !== index &&
      item.entity === entity &&
      (entity === "project" || item.project === details.project) &&
      (entity !== "plot" || (item.block || "") === details.block) &&
      String(item[titleKey] || record?.title || "").toLowerCase() === title.toLowerCase()
    );
    if (duplicate) {
      const error = entity === "plot"
        ? `Plot ${title} already exists in ${details.block || "the project's plots without a block"}.`
        : `A ${entity} with the name ${title} already exists.`;
      return { status: 409, error };
    }

    const notes = plotPrefix + JSON.stringify(details);
    if (notes.length > 4000) return { error: "The plot inventory details are too long to save." };
    const input = {
      module: "plot-management",
      title,
      contact: details.project || "",
      reference: details.block || "",
      status: entity === "plot" ? details.status || "Available" : "Active",
      amount: entity === "plot" && details.rate !== "" && details.rate != null
        ? `₹${Math.round(Number(details.saleValue) || 0).toLocaleString("en-IN")}`
        : "",
      notes,
    };
    const prepared = { record: existing?.record, details };
    if (existing) inventory[index] = prepared;
    else inventory.push(prepared);
    changes.push({ input, existing: existing?.record });
  }
  return { changes };
}

function prepareProjectStatusPlots(projectName, blockName, plots, records) {
  if (!projectName || !blockName || blockName.length > 140)
    return { error: "Enter a project and a block name of up to 140 characters." };
  if (!Array.isArray(plots) || plots.length > 100 || plots.some(plot => plot?.entity !== "plot" || plot.id))
    return { error: "Submit up to 100 new plots for this block." };

  const sameName = (a, b) => String(a || "").toLowerCase() === b.toLowerCase();
  if (records.some(record => record.module === "project-status" &&
    sameName(record.title, projectName) && sameName(record.reference, blockName)))
    return { status: 409, error: "This project and block are already listed in Project Status." };

  const inventory = records.filter(record => record.module === "plot-management").map(record => ({
    title: record.title,
    ...plotDetails(record),
  }));
  const existingProject = inventory.find(item => item.entity === "project" && sameName(item.name || item.title, projectName));
  const project = existingProject ? existingProject.name || existingProject.title : projectName;
  const existingBlock = inventory.find(item => item.entity === "block" && item.project === project && sameName(item.name || item.title, blockName));
  const block = existingBlock ? existingBlock.name || existingBlock.title : blockName;
  const entries = [];
  if (!existingProject) entries.push({ entity: "project", name: project });
  if (!existingBlock) entries.push({ entity: "block", project, name: block });
  entries.push(...plots.map(plot => ({ ...plot, project, block })));
  if (!entries.length) return { changes: [] };
  return preparePlotInventory(entries, records, 102);
}

module.exports = { preparePlotInventory, prepareProjectStatusPlots };
