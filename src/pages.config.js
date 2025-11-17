import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import NewAudit from './pages/NewAudit';
import AuditDetails from './pages/AuditDetails';
import AuditReport from './pages/AuditReport';
import AuditRecommendations from './pages/AuditRecommendations';
import EditSystems from './pages/EditSystems';
import Reports from './pages/Reports';
import ProjectAnalysis from './pages/ProjectAnalysis';
import MeasurementVerification from './pages/MeasurementVerification';
import NewMVPlan from './pages/NewMVPlan';
import MVPlanDetails from './pages/MVPlanDetails';
import BuildingEnvelopeAnalysis from './pages/BuildingEnvelopeAnalysis';
import FieldDataCollection from './pages/FieldDataCollection';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "Projects": Projects,
    "NewAudit": NewAudit,
    "AuditDetails": AuditDetails,
    "AuditReport": AuditReport,
    "AuditRecommendations": AuditRecommendations,
    "EditSystems": EditSystems,
    "Reports": Reports,
    "ProjectAnalysis": ProjectAnalysis,
    "MeasurementVerification": MeasurementVerification,
    "NewMVPlan": NewMVPlan,
    "MVPlanDetails": MVPlanDetails,
    "BuildingEnvelopeAnalysis": BuildingEnvelopeAnalysis,
    "FieldDataCollection": FieldDataCollection,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};