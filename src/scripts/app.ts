import { initData } from "@/scripts/data/boot";
import { onError } from "@/scripts/data/errors";
import { initAffectedLayer } from "@/scripts/features/affected-layer";
import { initAlertBanner } from "@/scripts/features/alert-banner";
import { initCentersLayer } from "@/scripts/features/centers-layer";
import { initMapFilter } from "@/scripts/features/map-filter";
import { initHeaderOffset } from "@/scripts/features/header-offset";
import { initMarkerActions } from "@/scripts/features/marker-actions";
import { initMarkerSheet } from "@/scripts/features/marker-sheet";
import { initVolunteerPanel } from "@/scripts/features/volunteer-panel";
import { initOffersPanel } from "@/scripts/features/offers-panel";
import { initAccordion } from "@/scripts/ui/accordion";
import { initCenterForm } from "@/scripts/features/center-form";
import { initCenterHistory } from "@/scripts/features/center-history";
import { initReportForm } from "@/scripts/features/report-form";
import { initReportHistory } from "@/scripts/features/report-history";
import { initReportList } from "@/scripts/features/report-list";
import { initReportTabs } from "@/scripts/features/report-tabs";
import { initShare } from "@/scripts/features/share";
import { initSyncBadge } from "@/scripts/features/sync-badge";
import { initUpdatesFeed } from "@/scripts/features/updates-feed";
import { initUserLocation } from "@/scripts/features/user-location";
import { initEmergencyStats } from "@/scripts/features/emergency-stats";
import { initEmergencyView } from "@/scripts/features/emergency-view";
import { loadAddresses } from "@/scripts/geo-index";
import { initMap } from "@/scripts/map";
import { initSheet } from "@/scripts/sheet";
import { startTimeTicker } from "@/scripts/ui/time";
import { showToast } from "@/scripts/ui/toast";
import { ARCHIVE } from "@/consts";

initMap("map");

const stats = initEmergencyStats();

initUserLocation(stats.hide);

initEmergencyView(stats);
initSheet();
initMarkerSheet();
initMarkerActions();
initShare();
initCentersLayer();

initAffectedLayer();

initMapFilter();

initHeaderOffset();
if (!ARCHIVE) initAlertBanner();

if (!ARCHIVE) {
  initReportTabs();
  initReportForm();
}

if (!ARCHIVE) {
  initReportHistory();
  initCenterForm();
  initCenterHistory();
}
initReportList();
initUpdatesFeed();
if (!ARCHIVE) {
  initOffersPanel();
  initVolunteerPanel();
  initAccordion("report", "report-card");
  initAccordion("offers");
  initAccordion("volunteer");
}
if (!ARCHIVE) initSyncBadge();

startTimeTicker();

if (!ARCHIVE) void loadAddresses();

onError(showToast);

void initData();
