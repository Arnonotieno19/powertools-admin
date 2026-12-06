import { Step, StepLabel, Stepper } from "@mui/material";

const defaultSteps = ["Source", "Products", "Quantities", "Review", "Complete"];

export default function WizardProgress({ current, labels = defaultSteps }) {
  return (
    <Stepper
      activeStep={current - 1}
      alternativeLabel
      aria-label={`Step ${current} of ${labels.length}`}
      sx={{
        px: { xs: 1, sm: 3 },
        py: { xs: 1.5, sm: 2.5 },
        borderBottom: "1px solid var(--border)",
        background: "#fafafa",
        overflow: "hidden",
        ".MuiStep-root": { px: { xs: 0.25, sm: 1 } },
        ".MuiStepLabel-label": {
          mt: { xs: 0.5, sm: 0.75 },
          fontSize: { xs: "9px", sm: "11px" },
          lineHeight: 1.15,
          whiteSpace: { xs: "normal", sm: "nowrap" },
        },
        ".MuiStepIcon-root": { color: "#dfe2e5", fontSize: { xs: 24, sm: 29 } },
        ".MuiStepIcon-root.Mui-active, .MuiStepIcon-root.Mui-completed": {
          color: "#ff9900",
        },
        ".MuiStepIcon-text": { fill: "#172334", fontWeight: 700 },
        ".MuiStepConnector-root": { top: { xs: 12, sm: 14 } },
        ".MuiStepConnector-line": { borderColor: "#dfe2e5", borderTopWidth: 2 },
        ".MuiStepConnector-root.Mui-active .MuiStepConnector-line, .MuiStepConnector-root.Mui-completed .MuiStepConnector-line": {
          borderColor: "#ff9900",
        },
      }}
    >
      {labels.map((label) => (
        <Step key={label}>
          <StepLabel>{label}</StepLabel>
        </Step>
      ))}
    </Stepper>
  );
}
