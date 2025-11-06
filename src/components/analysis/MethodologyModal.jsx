import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { BookOpen } from "lucide-react";

export default function MethodologyModal() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <BookOpen className="w-4 h-4" />
          Methodology & References
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Calculation Methodology and References</DialogTitle>
        </DialogHeader>
        <ScrollArea className="h-[60vh] pr-4">
          <div className="space-y-4 text-sm text-gray-700">
            <section>
              <h3 className="font-semibold text-gray-900">1) Bin Method Energy Analysis</h3>
              <ul className="list-disc ml-5 space-y-1">
                <li>UA = Σ(U ⋅ A) + 1.08 ⋅ CFM [BTU/hr-F]</li>
                <li>CFM = (ACH ⋅ Volume) / 60</li>
                <li>Q_internal = (W_lighting + W_equipment) ⋅ 3.412 + People ⋅ 245 [BTU/hr]</li>
                <li>T_hbp = T_heat_set − Q_internal / UA</li>
                <li>T_cbp = T_cool_set − (Q_internal + Q_solar_avg) / UA</li>
                <li>Heating_BTU = Σ max(UA ⋅ (T_hbp − T_bin), 0) ⋅ Hours_bin</li>
                <li>Cooling_BTU = Σ max(UA ⋅ (T_bin − T_cbp) + Q_internal + Q_solar_avg, 0) ⋅ Hours_bin</li>
                <li>Cooling_kWh = Cooling_BTU / (EER ⋅ 3412)</li>
                <li>Heating_Therms = Heating_BTU / (100,000 ⋅ AFUE)</li>
              </ul>
              <p className="mt-2 text-xs">
                References: ASHRAE Handbook—Fundamentals; DOE EnergyPlus Engineering Reference.
              </p>
            </section>

            <section>
              <h3 className="font-semibold text-gray-900">2) Emissions</h3>
              <ul className="list-disc ml-5 space-y-1">
                <li>CO2_elec = kWh ⋅ 0.000386 metric tons CO2/kWh (US avg)</li>
                <li>CO2_gas = Therms ⋅ 0.005306 metric tons CO2/therm</li>
              </ul>
              <p className="mt-2 text-xs">Reference: U.S. EPA eGRID 2022; EPA natural gas factors.</p>
            </section>

            <section>
              <h3 className="font-semibold text-gray-900">3) Lighting and Appliances Energy</h3>
              <ul className="list-disc ml-5 space-y-1">
                <li>Annual_kWh = (W ⋅ Qty ⋅ Hours_per_day ⋅ 365) / 1000</li>
              </ul>
              <p className="mt-2 text-xs">Reference: Basic electric energy equation.</p>
            </section>

            <section>
              <h3 className="font-semibold text-gray-900">4) Solar PV (separate module)</h3>
              <p>We use NREL PVWatts v6 API for production estimates.</p>
              <p className="mt-2 text-xs">Reference: https://developer.nrel.gov/docs/solar/pvwatts/</p>
            </section>

            <section>
              <h3 className="font-semibold text-gray-900">5) Financial Metrics</h3>
              <ul className="list-disc ml-5 space-y-1">
                <li>NPV = −Cost + Σ [Savings_t / (1 + r)^t]</li>
                <li>IRR: discount rate where NPV = 0</li>
                <li>Simple Payback = Cost / Annual Savings</li>
              </ul>
              <p className="mt-2 text-xs">Reference: Standard financial analysis definitions (DOE/EERE).</p>
            </section>

            <section>
              <h3 className="font-semibold text-gray-900">Notes</h3>
              <p>
                Where user inputs are missing, industry-standard defaults are used (documented above) to keep results physically
                plausible. For research-grade work, provide complete envelope and system data to override defaults.
              </p>
            </section>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}