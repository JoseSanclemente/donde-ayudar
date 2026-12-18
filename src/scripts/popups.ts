import { ARCHIVE } from "@/consts";
import { isCommunity, isExpired, type Center } from "@/scripts/centers";
import type { ReportGroup } from "@/scripts/cluster";
import { byCategory } from "@/scripts/resources";
import { statusInfo, STATUSES } from "@/scripts/status";
import { chipStyle, resourceChipHtml } from "@/scripts/ui/resource-chip";
import { contactCtaHtml, contactLinksHtml } from "@/scripts/ui/contact-cta";
import {
  directionsUrl,
  escapeHtml,
  linkifyHtml,
  NAV_ICON,
} from "@/scripts/ui/html";
import { caretHtml, SELECT_CHIP } from "@/scripts/ui/select";
import { relativeTime } from "@/scripts/ui/time";

export const CENTER_POPUP_KICKER: Record<
  Center["type"],
  { label: string; color: string; accent: string }
> = {
  acopio: {
    label: "Centro de acopio",
    color: "text-indigo-700",
    accent: "#4338ca",
  },
  albergue: {
    label: "Albergue",
    color: "text-amber-700",
    accent: "#b45309",
  },
  sangre: {
    label: "Banco de sangre",
    color: "text-rose-700",
    accent: "#be123c",
  },
  healthcare: {
    label: "Atención en salud",
    color: "text-blue-700",
    accent: "#1d4ed8",
  },
  municipio: {
    label: "Municipio que pide ayuda",
    color: "text-red-800",
    accent: "#991b1b",
  },
};

export const CENTER_POPUP_ORIGIN: Record<Center["origin"], string> = {
  curado: "Creado por la alcaldía",
  comunidad: "Creado por la comunidad",
};

export function centerPopupChipsTitle(center: Center): string {
  return center.type === "municipio" ? "Necesita" : "Recibe";
}

type CenterPopupProps = {
  center: Center;
  mine: boolean;
  shareButtonHtml: string;
};

export function renderCenterPopup({
  center,
  mine,
  shareButtonHtml,
}: CenterPopupProps): string {
  const paused = !center.isActive || isExpired(center);
  const expired = center.isActive && isExpired(center);
  const { label, color } = CENTER_POPUP_KICKER[center.type];
  const kickerLabel = expired
    ? `${label} · Sin confirmar`
    : paused
      ? `${label} · Cerrado por ahora`
      : label;
  const notAcceptingLabel =
    center.type === "sangre"
      ? "No recibe donantes por ahora"
      : "No recibe donaciones por ahora";
  const ctaClass = paused
    ? "center-cta center-cta-quiet flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-md font-semibold no-underline transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-300"
    : "center-cta flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-md font-semibold no-underline shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-300";
  const donationGroups = byCategory(center.donations, (item) => item);

  const status = expired
    ? `<p class="text-xs font-medium text-amber-700" data-time="${escapeHtml(center.updatedAt)}" data-time-prefix="Nadie confirma este punto desde ">Nadie confirma este punto desde ${escapeHtml(relativeTime(center.updatedAt))}</p>`
    : paused
      ? `<p class="text-xs font-medium text-amber-700">Cerrado por ahora</p>`
      : "";
  const notAccepting = center.acceptingDonations
    ? ""
    : `<p class="text-xs font-medium text-amber-700">${notAcceptingLabel}</p>`;
  const donations =
    donationGroups.length > 0
      ? `<div class="space-y-5!"><p class="text-xs m-0 font-semibold uppercase tracking-wide text-slate-500">${centerPopupChipsTitle(center)}</p>${donationGroups
          .map(
            (bucket) =>
              `<div><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">${escapeHtml(bucket.label)}</p><div class="mt-2 flex flex-wrap gap-2">${bucket.items
                .map(
                  (item) =>
                    `<span class="inline-block ${chipStyle(item, paused)}">${escapeHtml(item)}</span>`,
                )
                .join("")}</div></div>`,
          )
          .join("")}</div>`
      : "";
  const notes = center.notes
    ? `<p class="text-sm wrap-break-word text-slate-500">${
        isCommunity(center)
          ? escapeHtml(center.notes)
          : linkifyHtml(center.notes)
      }</p>`
    : "";
  const confirm =
    !ARCHIVE && expired
      ? `<button type="button" data-confirm-center="${escapeHtml(center.id)}" class="mt-2 w-full rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-300">Sigue abierto</button>`
      : "";
  const remove =
    !ARCHIVE && mine && isCommunity(center)
      ? `<button type="button" data-delete-center="${escapeHtml(center.id)}" data-point-name="${escapeHtml(center.name)}" class="mt-1 w-full text-xs font-medium text-slate-500 transition hover:text-red-600">Eliminar este punto</button>`
      : "";

  return `<div class="space-y-6!"><div class="space-y-1!"><p class="text-xs font-semibold uppercase tracking-wide ${paused ? "text-slate-500" : color}">${escapeHtml(kickerLabel)}</p><p class="text-lg font-semibold leading-tight text-slate-900 mt-3">${escapeHtml(center.name)}</p><p class="text-sm text-slate-500">${CENTER_POPUP_ORIGIN[center.origin]}</p><p data-address class="text-xs text-slate-600">${escapeHtml(center.address)}</p></div>${status}${notAccepting}<p class="text-xs text-slate-600">${escapeHtml(center.hours)}</p>${donations}${contactLinksHtml(center.contactWhatsapp, center.contactInstagram)}${notes}<div class="mt-1 flex items-stretch gap-2"><a class="${ctaClass}" href="${escapeHtml(directionsUrl(center.lat, center.lng))}" target="_blank" rel="noopener noreferrer">${NAV_ICON}Cómo llegar</a><div>${shareButtonHtml}</div></div>${confirm}${remove}</div>`;
}

type ReportPopupProps = {
  group: ReportGroup;
  freshAt: string;
  lastUpdate?: string;
  lastUpdateAt?: string;
  stale: boolean;
  statusSelectHtml: string;
  shareButtonHtml: string;
};

export function renderReportPopup({
  group,
  freshAt,
  lastUpdate,
  lastUpdateAt,
  stale,
  statusSelectHtml,
  shareButtonHtml,
}: ReportPopupProps): string {
  const { lead } = group;
  const date = new Date(lead.createdAt).toLocaleString("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const notes = group.reports
    .filter((report) => report.note)
    .slice(0, 2)
    .map((report) => ({
      body: report.note as string,
      createdAt: report.createdAt,
    }));
  const updates = [
    ...notes,
    ...(lastUpdate
      ? [{ body: lastUpdate, createdAt: lastUpdateAt ?? freshAt }]
      : []),
  ]
    .filter(
      (update, index, entries) =>
        entries.findIndex((entry) => entry.body === update.body) === index,
    )
    .reverse();
  const contacts = group.reports
    .filter((report) => report.contactName)
    .slice(0, 2);
  const resourceGroups = byCategory(
    group.resources,
    (resource) => resource.name,
  );

  const info = statusInfo(group.status);
  const statusHtml = ARCHIVE
    ? `<span class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${info.chip}">${escapeHtml(info.label)}</span>`
    : `<div>${statusSelectHtml}</div>`;
  const resources =
    resourceGroups.length === 0
      ? `<p class="text-sm text-slate-500">Todavía no dice qué necesita.</p>`
      : resourceGroups
          .map(
            (bucket) =>
              `<div><p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">${escapeHtml(bucket.label)}</p><div class="mt-1 flex flex-wrap gap-1">${bucket.items.map(resourceChipHtml).join("")}</div></div>`,
          )
          .join("");
  const updatesHtml =
    updates.length > 0
      ? `<div class="space-y-2"><p class="text-xs font-bold uppercase tracking-wide text-black">Últimas actualizaciones</p><ul class="divide-y divide-slate-200 mt-2">${updates
          .map(
            (update) =>
              `<li class="py-3 first:pt-0 last:pb-0 text-sm leading-snug text-slate-600"><p>${escapeHtml(update.body)}</p><p class="text-xs mt-1! text-slate-500">Publicado ${escapeHtml(relativeTime(update.createdAt))}</p></li>`,
          )
          .join("")}</ul></div>`
      : "";
  const contactsHtml = contacts
    .map((report) =>
      report.contactPhone
        ? contactCtaHtml(report.contactName ?? "", report.contactPhone, "mt-2")
        : `<p class="text-sm text-slate-600">Contacto: ${escapeHtml(report.contactName ?? "")}</p>`,
    )
    .join("");

  return `<div class="space-y-6">${statusHtml}<p class="text-xs ${stale ? "font-medium text-amber-700" : "text-slate-500"}">Actualizado ${escapeHtml(relativeTime(freshAt))}${stale ? " — confirma antes de ir" : ""}</p><div class="space-y-1 mt-3">${lead.placeName ? `<p class="text-base text-slate-600">${escapeHtml(lead.placeName)}</p>` : ""}<p class="text-lg font-semibold text-slate-900">${escapeHtml(lead.name)}</p></div>${group.reports.length > 1 ? `<p class="text-xs text-slate-500">${group.reports.length} reportes en este punto</p>` : ""}<div class="space-y-2">${resources}</div>${group.resources.length > 0 && group.pending === 0 ? `<p class="text-xs font-medium text-emerald-700">Necesidades cubiertas</p>` : ""}${updatesHtml}${contactsHtml}<div class="flex items-center justify-between gap-2"><p class="text-xs text-slate-500">Reportado el ${escapeHtml(date)}</p><div>${shareButtonHtml}</div></div></div>`;
}

export function statusSelectHtml(
  status: string,
  reportIds: string[],
  name: string,
): string {
  const options = STATUSES.map(
    (item) =>
      `<option value="${item.id}"${item.id === status ? " selected" : ""}>${escapeHtml(item.label)}</option>`,
  ).join("");

  return `<span
      class="inline-flex items-center gap-1 rounded-full border px-3 py-2 text-sm font-semibold ${statusInfo(status).chip}"
      title="Cómo está el punto ahora mismo"
    ><select
        data-status-select
        data-current="${escapeHtml(status)}"
        data-report-ids="${escapeHtml(reportIds.join(","))}"
        data-point-name="${escapeHtml(name)}"
        class="${SELECT_CHIP}"
        aria-label="Estado de ${escapeHtml(name)}"
        title="Cómo está el punto ahora mismo"
      >${options}</select
      >${caretHtml("chip")}</span>`;
}
