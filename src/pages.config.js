import AuditDetails from './pages/AuditDetails';
import AuditRecommendations from './pages/AuditRecommendations';
import AuditReport from './pages/AuditReport';
import BuildingEnvelopeAnalysis from './pages/BuildingEnvelopeAnalysis';
import Dashboard from './pages/Dashboard';
import EditSystems from './pages/EditSystems';
import FieldDataCollection from './pages/FieldDataCollection';
import Home from './pages/Home';
import MVPlanDetails from './pages/MVPlanDetails';
import MeasurementVerification from './pages/MeasurementVerification';
import NewAudit from './pages/NewAudit';
import NewMVPlan from './pages/NewMVPlan';
import ProjectAnalysis from './pages/ProjectAnalysis';
import Projects from './pages/Projects';
import Reports from './pages/Reports';
import EnergyAssistant from './pages/EnergyAssistant';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AuditDetails": AuditDetails,
    "AuditRecommendations": AuditRecommendations,
    "AuditReport": AuditReport,
    "BuildingEnvelopeAnalysis": BuildingEnvelopeAnalysis,
    "Dashboard": Dashboard,
    "EditSystems": EditSystems,
    "FieldDataCollection": FieldDataCollection,
    "Home": Home,
    "MVPlanDetails": MVPlanDetails,
    "MeasurementVerification": MeasurementVerification,
    "NewAudit": NewAudit,
    "NewMVPlan": NewMVPlan,
    "ProjectAnalysis": ProjectAnalysis,
    "Projects": Projects,
    "Reports": Reports,
    "EnergyAssistant": EnergyAssistant,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};