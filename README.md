# AI Fitness Coach

A production-ready Next.js 14 application that provides AI-powered push-up form analysis and coaching using MediaPipe BlazePose for real-time pose detection.

## Features

### Live Mode
- Real-time webcam-based push-up tracking
- Pose skeleton overlay with joint highlighting
- Intelligent rep counting with form validation
- Live coaching feedback and progress tracking
- Customizable targets and session duration

### Upload Mode
- Video file analysis (.mp4, .mov supported)
- Comprehensive form analysis with quality scoring
- Timeline visualization of elbow angles
- Detailed rep-by-rep breakdown
- CSV and HTML report generation

### History Mode
- Session data import/export
- Progress tracking over time
- Trend visualization for reps and quality scores

## Technical Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS + shadcn/ui
- **Pose Detection**: MediaPipe Tasks Web (BlazePose)
- **Charts**: Recharts
- **Processing**: 100% client-side (no server uploads)

## Getting Started

### Prerequisites
- Node.js 18+ 
- Modern browser with WebRTC support
- Camera access for live mode

### Installation

\`\`\`bash
# Clone the repository
git clone <repository-url>
cd ai-fitness-coach

# Install dependencies
npm install

# Start development server
npm run dev
\`\`\`

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Deployment

Deploy to Vercel with one click:

\`\`\`bash
# Build for production
npm run build

# Deploy to Vercel
npx vercel --prod
\`\`\`

## How It Works

### Pose Detection Pipeline
1. **MediaPipe BlazePose** detects 33 body landmarks per frame
2. **Angle Calculation** computes elbow and plank angles using vector math
3. **Smoothing** applies median filtering to reduce noise
4. **State Machine** tracks push-up phases (down/up) with timing validation
5. **Quality Scoring** evaluates form based on depth, plank position, and tempo

### Rep Counting Logic
- **Down Phase**: Elbow angle < 90° with minimum hold time (0.25s)
- **Up Phase**: Elbow angle > 160° with plank validation
- **Form Validation**: Shoulder-hip-ankle alignment > 150°
- **Timing**: Minimum 0.9s between reps to prevent bouncing

### Quality Assessment
- **Perfect**: Proper depth + plank + tempo (80-95 points)
- **Shallow**: Insufficient elbow flexion (60-80 points)  
- **Hip Sag**: Poor plank position (60-80 points)
- **Bounce**: Too fast tempo (60-80 points)

## Privacy & Security

- **No Server Uploads**: All video processing happens in the browser
- **Local Storage**: Session data stored client-side only
- **Camera Access**: Used only during active sessions
- **No Tracking**: No personal data collection or analytics

## Browser Compatibility

- Chrome 88+ (recommended)
- Firefox 85+
- Safari 14+
- Edge 88+

## Performance Optimization

- **WebAssembly**: MediaPipe uses WASM for efficient pose detection
- **GPU Acceleration**: Leverages WebGL when available
- **Frame Skipping**: Adaptive processing based on device capabilities
- **Memory Management**: Automatic cleanup of video streams and canvases

## Extending the App

### Swap ML Models
The heuristic scoring system can be replaced with trained models:

\`\`\`typescript
// lib/angles.ts - Replace scoreRep function
export function scoreRep(rep: RepSummary): { label: RepSummary['qualityLabel'], score: number } {
  // Replace with your trained model inference
  const prediction = await yourModel.predict(rep)
  return { label: prediction.label, score: prediction.confidence * 100 }
}
\`\`\`

### Add New Exercise Types
1. Define new pose landmarks in `lib/pose.ts`
2. Implement angle calculations in `lib/angles.ts`
3. Create exercise-specific state machine
4. Update UI components for new exercise

### Custom Integrations
- **Wearables**: Add heart rate monitoring
- **Audio**: Implement voice coaching with Web Speech API
- **Social**: Add workout sharing and challenges
- **Analytics**: Integrate with fitness tracking platforms

## Troubleshooting

### Camera Issues
- Ensure HTTPS connection (required for camera access)
- Check browser permissions for camera access
- Try different browsers if issues persist

### Performance Issues
- Close other applications using camera
- Reduce video resolution in browser settings
- Use Chrome for best MediaPipe performance

### Pose Detection Issues
- Ensure good lighting conditions
- Position camera to show full upper body
- Wear contrasting clothing against background

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- MediaPipe team for pose detection technology
- Vercel for hosting and deployment platform
- shadcn/ui for beautiful UI components
