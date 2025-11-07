import React, { useEffect, useState, createElement } from 'react'
import {
  SparklesIcon,
  SendIcon,
  ChevronDownIcon,
  LogOutIcon,
  UserIcon,
  ZoomInIcon,
  DownloadIcon,
  XIcon,
  ImageIcon,
  Wand2Icon,
  AlertCircleIcon,
  RefreshCwIcon,
  FolderDownIcon,
} from 'lucide-react'
import JSZip from 'jszip'
declare global {
  interface Window {
    puter: {
      ai: {
        txt2img: (
          prompt: string,
          options?: {
            model?: string
            quality?: string
            image_size?: string
            image_resolution?: string
          },
        ) => Promise<HTMLImageElement>
      }
      auth: {
        signIn: () => Promise<void>
        signOut: () => Promise<void>
        isSignedIn: () => boolean
      }
      authToken: string | null
      user: {
        username: string
        email?: string
      } | null
    }
  }
}
interface GeneratedImage {
  id: string
  element: HTMLImageElement
  model: string
  quality: string
  prompt: string
  imageSize?: string
  imageResolution?: string
}
export function ImageGenerator() {
  const [prompt, setPrompt] = useState('')
  const [selectedModel, setSelectedModel] = useState('gpt-image-1')
  const [selectedQuality, setSelectedQuality] = useState('low')
  const [selectedImageSize, setSelectedImageSize] = useState('square')
  const [selectedImageResolution, setSelectedImageResolution] = useState('2K')
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [scriptLoaded, setScriptLoaded] = useState(false)
  const [isSignedIn, setIsSignedIn] = useState(false)
  const [username, setUsername] = useState('')
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [previewImage, setPreviewImage] = useState<GeneratedImage | null>(null)
  const [uploadedImage, setUploadedImage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [scriptError, setScriptError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  // Add global error handler
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error('Global error caught:', event)
      // Check if it's a script error
      if (
        event.message === 'Script error.' ||
        event.message.includes('puter')
      ) {
        setScriptError(
          'Failed to load or initialize the AI service. This could be due to:\n' +
            '• Network connectivity issues\n' +
            '• The Puter service being temporarily unavailable\n' +
            '• Browser security settings blocking the script\n\n' +
            'Please try refreshing the page or check your internet connection.',
        )
        event.preventDefault()
      }
    }
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error('Unhandled promise rejection:', event.reason)
      if (event.reason && typeof event.reason === 'object') {
        const errorStr = String(event.reason).toLowerCase()
        if (errorStr.includes('puter') || errorStr.includes('script')) {
          setScriptError(
            'The AI service encountered an error. Please try:\n' +
              '• Refreshing the page\n' +
              '• Clearing your browser cache\n' +
              '• Using a different browser',
          )
          event.preventDefault()
        }
      }
    }
    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleUnhandledRejection)
    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleUnhandledRejection)
    }
  }, [])
  useEffect(() => {
    const loadScript = () => {
      // Check if script already exists
      const existingScript = document.querySelector(
        'script[src="https://js.puter.com/v2/"]',
      )
      // Only remove if we're retrying
      if (existingScript && retryCount > 0) {
        try {
          document.body.removeChild(existingScript)
        } catch (error) {
          console.error('Error removing existing script:', error)
        }
      }
      // Don't re-add if script already exists and this is first load
      if (existingScript && retryCount === 0) {
        console.log('Puter SDK script already exists, checking initialization')
        setTimeout(() => {
          try {
            if (window.puter && window.puter.ai && window.puter.ai.txt2img) {
              console.log('Puter SDK already initialized')
              setScriptLoaded(true)
              setScriptError(null)
              checkAuthStatus()
            } else {
              console.error('Puter SDK loaded but not initialized properly')
              setScriptError(
                'AI service failed to initialize. Please refresh the page.',
              )
            }
          } catch (error) {
            console.error('Error checking existing Puter SDK:', error)
            setScriptError(
              'Failed to initialize AI service. Please refresh the page.',
            )
          }
        }, 2000) // Increased timeout
        return existingScript
      }
      const script = document.createElement('script')
      script.src = '/puter/v2/'
      script.async = true
      script.crossOrigin = 'anonymous' // Add crossOrigin attribute
      script.onload = () => {
        console.log('Puter SDK script loaded successfully')
        // Increased timeout to give SDK more time to initialize
        setTimeout(() => {
          try {
            if (!window.puter) {
              console.error('Puter object not found after script load')
              setScriptError(
                'AI service failed to initialize. Please refresh the page.',
              )
              return
            }
            if (!window.puter.ai || !window.puter.ai.txt2img) {
              console.error('Puter AI methods not available')
              setScriptError(
                'AI service is not fully available. Please refresh the page.',
              )
              return
            }
            console.log('Puter SDK initialized successfully')
            setScriptLoaded(true)
            setScriptError(null)
            checkAuthStatus()
          } catch (error) {
            console.error('Error initializing Puter:', error)
            setScriptError(
              `Failed to initialize AI service: ${error instanceof Error ? error.message : 'Unknown error'}. Please refresh the page.`,
            )
          }
        }, 2000) // Increased from 1000ms to 2000ms
      }
      script.onerror = (error) => {
        console.error('Failed to load Puter SDK:', error)
        setScriptError(
          'Failed to load AI service. Please check your internet connection and refresh the page.',
        )
      }
      try {
        document.body.appendChild(script)
      } catch (error) {
        console.error('Error appending script:', error)
        setScriptError('Failed to load AI service script.')
      }
      return script
    }
    const script = loadScript()
    return () => {
      // Only clean up if we added a new script
      if (script && document.body.contains(script) && retryCount > 0) {
        try {
          document.body.removeChild(script)
        } catch (error) {
          console.error('Error removing script:', error)
        }
      }
    }
  }, [retryCount])
  const handleRetry = () => {
    setScriptError(null)
    setScriptLoaded(false)
    setRetryCount((prev) => prev + 1)
  }
  const checkAuthStatus = () => {
    try {
      if (window.puter && window.puter.auth) {
        const signedIn = window.puter.auth.isSignedIn()
        setIsSignedIn(signedIn)
        if (signedIn && window.puter.user) {
          setUsername(window.puter.user.username)
        }
      }
    } catch (error) {
      console.error('Error checking auth status:', error)
      setScriptError(
        'Failed to check authentication status. Please refresh the page.',
      )
    }
  }
  const handleSignIn = async () => {
    try {
      await window.puter.auth.signIn()
      checkAuthStatus()
    } catch (error) {
      console.error('Sign in error:', error)
    }
  }
  const handleSignOut = async () => {
    try {
      await window.puter.auth.signOut()
      setIsSignedIn(false)
      setUsername('')
      setShowUserMenu(false)
    } catch (error) {
      console.error('Sign out error:', error)
    }
  }
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setUploadedImage(event.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }
  const enhancePrompt = () => {
    const enhancements = [
      'highly detailed, professional photography, 8k resolution',
      'cinematic lighting, ultra realistic, award winning',
      'masterpiece, best quality, photorealistic, stunning',
      'beautiful composition, dramatic lighting, high detail',
    ]
    const randomEnhancement =
      enhancements[Math.floor(Math.random() * enhancements.length)]
    setPrompt((prev) => `${prev}, ${randomEnhancement}`)
  }
  const downloadImage = (image: GeneratedImage) => {
    const link = document.createElement('a')
    link.href = image.element.src
    link.download = `imageai-${image.id}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
  const downloadAllImages = async () => {
    if (generatedImages.length === 0) return
    try {
      const zip = new JSZip()
      const imagesFolder = zip.folder('images')
      if (!imagesFolder) return
      // Add each image to the zip
      for (const image of generatedImages) {
        // Fetch the image data
        const response = await fetch(image.element.src)
        const blob = await response.blob()
        // Create a clean filename from the prompt
        const cleanPrompt = image.prompt
          .substring(0, 50)
          .replace(/[^a-z0-9]/gi, '_')
          .toLowerCase()
        const filename = `${image.id}_${cleanPrompt}.png`
        imagesFolder.file(filename, blob)
      }
      // Generate the zip file
      const zipBlob = await zip.generateAsync({
        type: 'blob',
      })
      // Download the zip file
      const link = document.createElement('a')
      link.href = URL.createObjectURL(zipBlob)
      link.download = `imageai_generated_${Date.now()}.zip`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(link.href)
    } catch (error) {
      console.error('Error creating zip file:', error)
      setErrorMessage('Failed to download all images. Please try again.')
    }
  }
  const models = [
    // Google Models
    {
      value: 'gemini-2.5-flash-image-preview',
      label: 'Gemini 2.5 Flash',
      category: 'Google',
    },
    {
      value: 'google/flash-image-2.5',
      label: 'Google Flash Image 2.5',
      category: 'Google',
    },
    {
      value: 'google/imagen-4.0-fast',
      label: 'Google Imagen 4.0 Fast',
      category: 'Google',
    },
    {
      value: 'google/imagen-4.0-preview',
      label: 'Google Imagen 4.0 Preview',
      category: 'Google',
    },
    {
      value: 'google/imagen-4.0-ultra',
      label: 'Google Imagen 4.0 Ultra',
      category: 'Google',
    },
    // OpenAI Models
    {
      value: 'gpt-image-1',
      label: 'GPT Image 1',
      category: 'OpenAI',
    },
    {
      value: 'gpt-image-1-mini',
      label: 'GPT Image 1 Mini',
      category: 'OpenAI',
    },
    {
      value: 'dall-e-3',
      label: 'DALL-E 3',
      category: 'OpenAI',
    },
    {
      value: 'dall-e-2',
      label: 'DALL-E 2',
      category: 'OpenAI',
    },
    // Black Forest Labs (FLUX)
    {
      value: 'black-forest-labs/FLUX.1.1-pro',
      label: 'FLUX 1.1 Pro',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-pro',
      label: 'FLUX 1 Pro',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-dev',
      label: 'FLUX 1 Dev',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-dev-lora',
      label: 'FLUX 1 Dev LoRA',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-schnell',
      label: 'FLUX 1 Schnell',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-schnell-Free',
      label: 'FLUX 1 Schnell Free',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-Canny-pro',
      label: 'FLUX 1 Canny Pro',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-kontext-dev',
      label: 'FLUX 1 Kontext Dev',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-kontext-max',
      label: 'FLUX 1 Kontext Max',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-kontext-pro',
      label: 'FLUX 1 Kontext Pro',
      category: 'Black Forest Labs',
    },
    {
      value: 'black-forest-labs/FLUX.1-krea-dev',
      label: 'FLUX 1 Krea Dev',
      category: 'Black Forest Labs',
    },
    // Stability AI
    {
      value: 'stabilityai/stable-diffusion-3-medium',
      label: 'Stable Diffusion 3 Medium',
      category: 'Stability AI',
    },
    {
      value: 'stabilityai/stable-diffusion-xl-base-1.0',
      label: 'Stable Diffusion XL Base 1.0',
      category: 'Stability AI',
    },
    // ByteDance
    {
      value: 'ByteDance-Seed/Seedream-3.0',
      label: 'Seedream 3.0',
      category: 'ByteDance',
    },
    {
      value: 'ByteDance-Seed/Seedream-4.0',
      label: 'Seedream 4.0',
      category: 'ByteDance',
    },
    // HiDream AI
    {
      value: 'HiDream-ai/HiDream-I1-Dev',
      label: 'HiDream I1 Dev',
      category: 'HiDream AI',
    },
    {
      value: 'HiDream-ai/HiDream-I1-Fast',
      label: 'HiDream I1 Fast',
      category: 'HiDream AI',
    },
    {
      value: 'HiDream-ai/HiDream-I1-Full',
      label: 'HiDream I1 Full',
      category: 'HiDream AI',
    },
    // Other Models
    {
      value: 'Lykon/DreamShaper',
      label: 'DreamShaper',
      category: 'Lykon',
    },
    {
      value: 'Qwen/Qwen-Image',
      label: 'Qwen Image',
      category: 'Qwen',
    },
    {
      value: 'RunDiffusion/Juggernaut-pro-flux',
      label: 'Juggernaut Pro Flux',
      category: 'RunDiffusion',
    },
    {
      value: 'Rundiffusion/Juggernaut-Lightning-Flux',
      label: 'Juggernaut Lightning Flux',
      category: 'RunDiffusion',
    },
    {
      value: 'ideogram/ideogram-3.0',
      label: 'Ideogram 3.0',
      category: 'Ideogram',
    },
  ]
  const imageSizeOptions = [
    {
      value: 'square',
      label: 'Square',
    },
    {
      value: 'square_hd',
      label: 'Square HD',
    },
    {
      value: 'portrait_4_3',
      label: 'Portrait 3:4',
    },
    {
      value: 'portrait_3_2',
      label: 'Portrait 2:3',
    },
    {
      value: 'portrait_16_9',
      label: 'Portrait 9:16',
    },
    {
      value: 'landscape_4_3',
      label: 'Landscape 4:3',
    },
    {
      value: 'landscape_3_2',
      label: 'Landscape 3:2',
    },
    {
      value: 'landscape_16_9',
      label: 'Landscape 16:9',
    },
    {
      value: 'landscape_21_9',
      label: 'Landscape 21:9',
    },
  ]
  const imageResolutionOptions = [
    {
      value: '1K',
      label: '1K',
    },
    {
      value: '2K',
      label: '2K',
    },
    {
      value: '4K',
      label: '4K',
    },
  ]
  const quickPrompts = [
    {
      icon: '🎨',
      label: 'Abstract Art',
      prompt: 'Vibrant abstract art with flowing colors and geometric shapes',
    },
    {
      icon: '🏞️',
      label: 'Landscape',
      prompt: 'A peaceful mountain landscape at sunset with dramatic clouds',
    },
    {
      icon: '🌌',
      label: 'Space',
      prompt: 'A stunning view of a galaxy with nebulas and stars',
    },
    {
      icon: '🏙️',
      label: 'Cityscape',
      prompt: 'A futuristic cyberpunk city at night with neon lights',
    },
    {
      icon: '🐾',
      label: 'Animals',
      prompt: 'A majestic lion in the African savanna during golden hour',
    },
    {
      icon: '🎭',
      label: 'Portrait',
      prompt: 'A cinematic portrait of a person with dramatic lighting',
    },
  ]
  const getQualityOptions = () => {
    if (selectedModel === 'dall-e-3') {
      return [
        {
          value: 'standard',
          label: 'Standard',
        },
        {
          value: 'hd',
          label: 'HD',
        },
      ]
    } else if (
      selectedModel === 'gpt-image-1' ||
      selectedModel === 'gpt-image-1-mini'
    ) {
      return [
        {
          value: 'low',
          label: 'Low',
        },
        {
          value: 'medium',
          label: 'Medium',
        },
        {
          value: 'high',
          label: 'High',
        },
      ]
    } else if (selectedModel === 'gemini-2.5-flash-image-preview') {
      return []
    } else {
      return [
        {
          value: 'standard',
          label: 'Standard',
        },
      ]
    }
  }
  const handleGenerate = async () => {
    if (!scriptLoaded || !prompt.trim()) return
    if (!isSignedIn) {
      setErrorMessage('Please sign in to generate images')
      return
    }
    // Validate Puter API is available
    if (!window.puter || !window.puter.ai || !window.puter.ai.txt2img) {
      setErrorMessage(
        'AI service is not available. Please refresh the page and try again.',
      )
      return
    }
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const options: {
        model?: string
        quality?: string
        size?: string
        aspect_ratio?: string
        width?: number
        height?: number
      } = {
        model: selectedModel,
      }
      // Add quality if applicable
      if (getQualityOptions().length > 0) {
        options.quality = selectedQuality
      }
      // Map image size to proper aspect ratios and dimensions
      const aspectRatioMap: Record<string, string> = {
        square: '1:1',
        square_hd: '1:1',
        portrait_4_3: '3:4',
        portrait_3_2: '2:3',
        portrait_16_9: '9:16',
        landscape_4_3: '4:3',
        landscape_3_2: '3:2',
        landscape_16_9: '16:9',
        landscape_21_9: '21:9',
      }
      // Base dimensions for each aspect ratio
      const dimensionMap: Record<
        string,
        {
          width: number
          height: number
        }
      > = {
        square: {
          width: 1024,
          height: 1024,
        },
        square_hd: {
          width: 1024,
          height: 1024,
        },
        portrait_4_3: {
          width: 768,
          height: 1024,
        },
        portrait_3_2: {
          width: 683,
          height: 1024,
        },
        portrait_16_9: {
          width: 576,
          height: 1024,
        },
        landscape_4_3: {
          width: 1024,
          height: 768,
        },
        landscape_3_2: {
          width: 1024,
          height: 683,
        },
        landscape_16_9: {
          width: 1024,
          height: 576,
        },
        landscape_21_9: {
          width: 1024,
          height: 439,
        },
      }
      // Get base dimensions
      const baseDimensions =
        dimensionMap[selectedImageSize] || dimensionMap.square
      // Apply resolution scaling
      const resolutionMultiplier =
        selectedImageResolution === '4K'
          ? 2
          : selectedImageResolution === '2K'
            ? 1.5
            : 1
      // Calculate final dimensions
      const finalWidth = Math.round(baseDimensions.width * resolutionMultiplier)
      const finalHeight = Math.round(
        baseDimensions.height * resolutionMultiplier,
      )
      // Set dimensions
      options.width = finalWidth
      options.height = finalHeight
      // Set aspect ratio in standard format
      const aspectRatio = aspectRatioMap[selectedImageSize] || '1:1'
      options.aspect_ratio = aspectRatio
      // For DALL-E models, use the size parameter instead
      if (selectedModel === 'dall-e-3' || selectedModel === 'dall-e-2') {
        // DALL-E 3 supports: 1024x1024, 1792x1024, 1024x1792
        // DALL-E 2 supports: 256x256, 512x512, 1024x1024
        if (selectedModel === 'dall-e-3') {
          if (aspectRatio === '16:9' || aspectRatio === '21:9') {
            options.size = '1792x1024'
          } else if (aspectRatio === '9:16') {
            options.size = '1024x1792'
          } else {
            options.size = '1024x1024'
          }
        } else {
          options.size = '1024x1024'
        }
        // Remove width/height for DALL-E as it uses size parameter
        delete options.width
        delete options.height
        delete options.aspect_ratio
      }
      console.log('=== Image Generation Request ===')
      console.log('Model:', selectedModel)
      console.log('Prompt:', prompt)
      console.log('Selected Size:', selectedImageSize)
      console.log('Selected Resolution:', selectedImageResolution)
      console.log('Aspect Ratio:', aspectRatio)
      console.log('Calculated Dimensions:', `${finalWidth}x${finalHeight}`)
      console.log('Options:', JSON.stringify(options, null, 2))
      console.log('Puter API available:', !!window.puter?.ai?.txt2img)
      console.log('Auth token:', !!window.puter?.authToken)
      const imageElement = await window.puter.ai.txt2img(prompt, options)
      console.log('=== Image Generation Response ===')
	  // 🧩 Save generated image to backend
try {
  await fetch("http://localhost:3001/save-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageUrl: imageElement.src }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.success) {
        console.log("✅ Image saved to:", `/public/images/${data.file}`);
      } else {
        console.error("❌ Image save failed:", data.error);
      }
    });
} catch (err) {
  console.error("Save image request failed:", err);
}
      console.log('Image element received:', !!imageElement)
      console.log('Image src:', imageElement?.src?.substring(0, 100))
      console.log(
        'Image dimensions:',
        imageElement?.width,
        'x',
        imageElement?.height,
      )
      if (!imageElement || !imageElement.src) {
        throw new Error('Failed to generate image: No image data received')
      }
      const newImage: GeneratedImage = {
        id: Date.now().toString(),
        element: imageElement,
        model: selectedModel,
        quality: selectedQuality,
        prompt: prompt,
        imageSize: selectedImageSize,
        imageResolution:
          selectedModel === 'gemini-2.5-flash-image-preview'
            ? '4K'
            : selectedImageResolution,
      }
      setGeneratedImages((prev) => [newImage, ...prev])
      setErrorMessage(null)
      console.log('✓ Image generation successful')
      console.log(
        'Final image size:',
        imageElement.width,
        'x',
        imageElement.height,
      )
      console.log('Expected aspect ratio:', aspectRatio)
    } catch (error) {
      console.error('=== Image Generation Error ===')
      console.error('Error object:', error)
      console.error('Error type:', typeof error)
      console.error('Error constructor:', error?.constructor?.name)
      if (error instanceof Error) {
        console.error('Error message:', error.message)
        console.error('Error stack:', error.stack)
      }
      let errorMsg = 'Failed to generate image. '
      if (error instanceof Error) {
        const errorMessage = error.message.toLowerCase()
        const errorString = String(error).toLowerCase()
        // Check for rate limit errors
        if (
          errorMessage.includes('rate limit') ||
          errorMessage.includes('too many requests') ||
          errorMessage.includes('429') ||
          errorMessage.includes('quota exceeded') ||
          errorMessage.includes('limit exceeded') ||
          errorString.includes('rate limit')
        ) {
          errorMsg =
            'Rate limit reached. You have generated too many images in a short time. Please wait a few minutes before trying again.'
        }
        // Check for authentication errors
        else if (
          errorMessage.includes('auth') ||
          errorMessage.includes('unauthorized') ||
          errorMessage.includes('401') ||
          errorMessage.includes('forbidden') ||
          errorMessage.includes('403')
        ) {
          errorMsg =
            'Authentication error. Please try signing out and signing in again.'
        }
        // Check for network errors
        else if (
          errorMessage.includes('network') ||
          errorMessage.includes('fetch') ||
          errorMessage.includes('timeout') ||
          errorMessage.includes('connection')
        ) {
          errorMsg +=
            'Network error. Please check your internet connection and try again.'
        }
        // Check for model-specific errors
        else if (
          errorMessage.includes('model') ||
          errorMessage.includes('not found') ||
          errorMessage.includes('unavailable')
        ) {
          errorMsg += `The selected model (${selectedModel}) may be temporarily unavailable. Try selecting a different model or wait a few moments.`
        }
        // Check for content policy violations
        else if (
          errorMessage.includes('content') ||
          errorMessage.includes('policy') ||
          errorMessage.includes('safety') ||
          errorMessage.includes('inappropriate')
        ) {
          errorMsg +=
            'Your prompt may violate content policies. Please try rephrasing your request.'
        }
        // Provide the actual error message if available
        else if (error.message && error.message.length < 200) {
          errorMsg += error.message
        }
        // Generic fallback
        else {
          errorMsg +=
            'An unexpected error occurred. This might be due to:\n• High demand on the AI service\n• Temporary service issues\n• Invalid prompt or settings\n\nPlease try again in a few moments or try a different model.'
        }
      } else {
        errorMsg +=
          'An unexpected error occurred. Please try:\n• Refreshing the page\n• Signing out and back in\n• Selecting a different model\n• Simplifying your prompt'
      }
      setErrorMessage(errorMsg)
    } finally {
      setIsLoading(false)
    }
  }
  const handleQuickPrompt = (promptText: string) => {
    setPrompt(promptText)
  }
  return (
    <div className="w-full min-h-screen bg-[#1A1A1A]">
      {/* Header */}
      <header className="border-b border-[#333333] bg-[#202020]/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="container mx-auto px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-gradient-to-br from-[#FF7B45] to-[#FF9A6E] rounded-xl flex items-center justify-center shadow-lg shadow-[rgba(255,123,69,0.3)]">
              <SparklesIcon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </div>
            <span
              className="text-xl sm:text-2xl font-semibold text-[#E8E8E8]"
              style={{
                textShadow: '0 0 10px rgba(255,123,69,0.0)',
              }}
            >
              ImageAI
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 relative">
            {!scriptLoaded ? (
              <div className="flex items-center gap-2 text-[#A1A1A1]">
                <div className="w-4 h-4 border-2 border-[#A1A1A1] border-t-transparent rounded-full animate-spin" />
                <span className="text-xs sm:text-sm hidden sm:inline">
                  Loading...
                </span>
              </div>
            ) : isSignedIn ? (
              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] hover:shadow-lg hover:shadow-[rgba(255,123,69,0.4)] text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl transition-all"
                >
                  <div className="w-6 h-6 sm:w-7 sm:h-7 bg-[#00F5D4] rounded-full flex items-center justify-center text-xs sm:text-sm font-bold text-[#1A1A1A]">
                    {username.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-xs sm:text-sm font-medium hidden sm:inline">
                    {username}
                  </span>
                  <ChevronDownIcon className="w-3 h-3 sm:w-4 sm:h-4" />
                </button>
                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-48 sm:w-56 bg-[#2B2B2B] backdrop-blur-xl border border-[#333333] rounded-xl shadow-2xl overflow-hidden z-50">
                    <div className="p-3 sm:p-4 border-b border-[#333333]">
                      <p className="text-[#E8E8E8] font-medium text-sm sm:text-base">
                        {username}
                      </p>
                      <p className="text-[#A1A1A1] text-xs sm:text-sm mt-1">
                        Signed in
                      </p>
                    </div>
                    <button
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-3 px-3 sm:px-4 py-2 sm:py-3 text-[#A1A1A1] hover:bg-[#333333] hover:text-[#E8E8E8] transition-colors text-sm sm:text-base"
                    >
                      <LogOutIcon className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={handleSignIn}
                className="flex items-center gap-2 bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] hover:shadow-lg hover:shadow-[rgba(255,123,69,0.4)] text-white px-3 sm:px-5 py-2 sm:py-2.5 rounded-xl transition-all font-medium text-xs sm:text-sm"
              >
                <UserIcon className="w-3 h-3 sm:w-4 sm:h-4" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {/* Main Content */}
      <main className="container mx-auto px-4 sm:px-6 py-8 sm:py-12 max-w-7xl">
        {/* Hero Section */}
        <div className="text-center mb-10 sm:mb-16">
          <h1
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-[#E8E8E8] mb-4 sm:mb-6 leading-tight"
            style={{
              textShadow: '0 0 15px rgba(255,123,69,0.0)',
            }}
          >
            Create{' '}
            <span className="bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] bg-clip-text text-transparent">
              Stunning Images
            </span>
            <br />
            with AI
          </h1>
          <p className="text-[#A1A1A1] text-base sm:text-lg md:text-xl max-w-2xl mx-auto px-4">
            Transform your ideas into beautiful visuals with cutting-edge AI
            models
          </p>
        </div>
        {/* Auth Warning */}
        {!isSignedIn && scriptLoaded && (
          <div className="mb-6 sm:mb-8 bg-[#2B2B2B] border border-[#333333] rounded-2xl p-4 sm:p-5 backdrop-blur-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-[#FF7B45] to-[#FF9A6E] rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-[rgba(255,123,69,0.3)]">
                <UserIcon className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div className="flex-1">
                <p className="text-[#E8E8E8] font-semibold text-base sm:text-lg">
                  Sign in to get started
                </p>
                <p className="text-[#A1A1A1] text-xs sm:text-sm mt-1">
                  Create an account to generate unlimited AI images
                </p>
              </div>
              <button
                onClick={handleSignIn}
                className="w-full sm:w-auto bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] hover:shadow-lg hover:shadow-[rgba(255,123,69,0.4)] text-white px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl transition-all font-medium text-sm sm:text-base"
              >
                Sign In
              </button>
            </div>
          </div>
        )}
        {/* Script Error Warning */}
        {scriptError && (
          <div className="mb-6 sm:mb-8 bg-[#2B2B2B] border border-red-500/50 rounded-2xl p-4 sm:p-5 backdrop-blur-sm">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-red-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <AlertCircleIcon className="w-5 h-5 sm:w-6 sm:h-6 text-red-500" />
              </div>
              <div className="flex-1">
                <p className="text-red-400 font-semibold text-base sm:text-lg mb-1">
                  Service Error
                </p>
                <p className="text-[#A1A1A1] text-xs sm:text-sm mb-3">
                  {scriptError}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={handleRetry}
                    className="flex items-center gap-2 bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] hover:shadow-lg hover:shadow-[rgba(255,123,69,0.4)] text-white px-4 py-2 rounded-lg transition-all font-medium text-sm"
                  >
                    <RefreshCwIcon className="w-4 h-4" />
                    Retry
                  </button>
                  <button
                    onClick={() => window.location.reload()}
                    className="bg-[#333333] hover:bg-[#404040] text-white px-4 py-2 rounded-lg transition-all font-medium text-sm"
                  >
                    Refresh Page
                  </button>
                </div>
              </div>
              <button
                onClick={() => setScriptError(null)}
                className="text-[#A1A1A1] hover:text-[#E8E8E8] transition-colors"
              >
                <XIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        )}
        {/* Error Message */}
        {errorMessage && (
          <div className="mb-6 sm:mb-8 bg-[#2B2B2B] border border-red-500/50 rounded-2xl p-4 sm:p-5 backdrop-blur-sm">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-red-500/20 rounded-xl flex items-center justify-center flex-shrink-0">
                <AlertCircleIcon className="w-5 h-5 sm:w-6 sm:h-6 text-red-500" />
              </div>
              <div className="flex-1">
                <p className="text-red-400 font-semibold text-base sm:text-lg mb-1">
                  Generation Error
                </p>
                <p className="text-[#A1A1A1] text-xs sm:text-sm">
                  {errorMessage}
                </p>
              </div>
              <button
                onClick={() => setErrorMessage(null)}
                className="text-[#A1A1A1] hover:text-[#E8E8E8] transition-colors"
              >
                <XIcon className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        )}
        {/* Input Section */}
        <div className="mb-8 sm:mb-10">
          <div className="bg-[#2B2B2B] backdrop-blur-xl rounded-2xl sm:rounded-3xl border border-[#333333] p-4 sm:p-6 md:p-8 shadow-2xl">
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-4 sm:mb-5">
              <div className="flex-1">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your image in detail..."
                  className="w-full bg-[#202020] text-[#E8E8E8] placeholder-[#A1A1A1] px-4 sm:px-5 py-3 sm:py-4 rounded-xl sm:rounded-2xl border border-[#333333] focus:border-[#00F5D4] focus:ring-2 focus:ring-[#00F5D4]/20 focus:outline-none resize-none transition-all text-sm sm:text-base md:text-lg"
                  rows={4}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleGenerate()
                    }
                  }}
                  disabled={!isSignedIn}
                />
              </div>
              <button
                onClick={handleGenerate}
                disabled={
                  isLoading || !scriptLoaded || !prompt.trim() || !isSignedIn
                }
                className="bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] hover:shadow-lg hover:shadow-[rgba(255,123,69,0.4)] text-white p-3 sm:p-4 rounded-xl sm:rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed transition-all h-fit self-end"
              >
                {isLoading ? (
                  <div className="w-6 h-6 sm:w-7 sm:h-7 border-3 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <SendIcon className="w-6 h-6 sm:w-7 sm:h-7" />
                )}
              </button>
            </div>
            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 sm:gap-3 mb-4 sm:mb-5">
              <button
                onClick={enhancePrompt}
                disabled={!isSignedIn || !prompt.trim()}
                className="flex items-center gap-2 bg-[#202020] hover:bg-[#333333] text-[#FF7B45] hover:text-[#FF9A6E] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-[#333333] hover:border-[#FF7B45]/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm"
              >
                <Wand2Icon className="w-3 h-3 sm:w-4 sm:h-4" />
                <span className="font-medium">Enhance</span>
              </button>
              <label className="flex items-center gap-2 bg-[#202020] hover:bg-[#333333] text-[#00F5D4] hover:text-[#00F5D4]/80 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-[#333333] hover:border-[#00F5D4]/50 transition-all cursor-pointer text-xs sm:text-sm">
                <ImageIcon className="w-3 h-3 sm:w-4 sm:h-4" />
                <span className="font-medium">Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                  disabled={!isSignedIn}
                />
              </label>
            </div>
            {/* Uploaded Image Preview */}
            {uploadedImage && (
              <div className="mb-4 sm:mb-5 relative inline-block">
                <img
                  src={uploadedImage}
                  alt="Reference"
                  className="w-24 h-24 sm:w-32 sm:h-32 object-cover rounded-xl border-2 border-[#00F5D4]/50"
                />
                <button
                  onClick={() => setUploadedImage(null)}
                  className="absolute -top-2 -right-2 bg-[#FF7B45] hover:bg-[#FF9A6E] text-white rounded-full p-1 transition-colors"
                >
                  <XIcon className="w-3 h-3 sm:w-4 sm:h-4" />
                </button>
              </div>
            )}
            {/* Quick Prompts */}
            <div className="flex flex-wrap gap-2 mb-4 sm:mb-5">
              {quickPrompts.map((item, index) => (
                <button
                  key={index}
                  onClick={() => handleQuickPrompt(item.prompt)}
                  disabled={!isSignedIn}
                  className="flex items-center gap-1.5 sm:gap-2 bg-[#202020] hover:bg-[#333333] text-[#A1A1A1] hover:text-[#E8E8E8] px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-[#333333] hover:border-[#FF7B45]/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm"
                >
                  <span className="text-sm sm:text-lg">{item.icon}</span>
                  <span className="font-medium">{item.label}</span>
                </button>
              ))}
            </div>
            {/* Settings */}
            <div className="space-y-3 sm:space-y-4">
              {/* Model Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[#A1A1A1] mb-2">
                    Model
                  </label>
                  <select
                    value={selectedModel}
                    onChange={(e) => {
                      setSelectedModel(e.target.value)
                      const qualityOptions = getQualityOptions()
                      if (qualityOptions.length > 0) {
                        setSelectedQuality(qualityOptions[0].value)
                      }
                    }}
                    disabled={!isSignedIn}
                    className="w-full bg-[#202020] text-[#E8E8E8] px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-[#333333] focus:border-[#00F5D4] focus:ring-2 focus:ring-[#00F5D4]/20 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                  >
                    <optgroup label="Google">
                      {models
                        .filter((m) => m.category === 'Google')
                        .map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="OpenAI">
                      {models
                        .filter((m) => m.category === 'OpenAI')
                        .map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Black Forest Labs (FLUX)">
                      {models
                        .filter((m) => m.category === 'Black Forest Labs')
                        .map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Stability AI">
                      {models
                        .filter((m) => m.category === 'Stability AI')
                        .map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="ByteDance">
                      {models
                        .filter((m) => m.category === 'ByteDance')
                        .map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="HiDream AI">
                      {models
                        .filter((m) => m.category === 'HiDream AI')
                        .map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Other">
                      {models
                        .filter(
                          (m) =>
                            ![
                              'Google',
                              'OpenAI',
                              'Black Forest Labs',
                              'Stability AI',
                              'ByteDance',
                              'HiDream AI',
                            ].includes(m.category),
                        )
                        .map((model) => (
                          <option key={model.value} value={model.value}>
                            {model.label}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>
                {getQualityOptions().length > 0 && (
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-[#A1A1A1] mb-2">
                      Quality
                    </label>
                    <select
                      value={selectedQuality}
                      onChange={(e) => setSelectedQuality(e.target.value)}
                      disabled={!isSignedIn}
                      className="w-full bg-[#202020] text-[#E8E8E8] px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-[#333333] focus:border-[#00F5D4] focus:ring-2 focus:ring-[#00F5D4]/20 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                    >
                      {getQualityOptions().map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              {/* Image Size and Resolution */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[#A1A1A1] mb-2">
                    Image Size (Aspect Ratio)
                  </label>
                  <select
                    value={selectedImageSize}
                    onChange={(e) => setSelectedImageSize(e.target.value)}
                    disabled={!isSignedIn}
                    className="w-full bg-[#202020] text-[#E8E8E8] px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-[#333333] focus:border-[#00F5D4] focus:ring-2 focus:ring-[#00F5D4]/20 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                  >
                    {imageSizeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-medium text-[#A1A1A1] mb-2">
                    {selectedModel === 'gemini-2.5-flash-image-preview'
                      ? 'Resolution (Auto: 4K)'
                      : 'Resolution'}
                  </label>
                  <select
                    value={
                      selectedModel === 'gemini-2.5-flash-image-preview'
                        ? '4K'
                        : selectedImageResolution
                    }
                    onChange={(e) => setSelectedImageResolution(e.target.value)}
                    disabled={
                      !isSignedIn ||
                      selectedModel === 'gemini-2.5-flash-image-preview'
                    }
                    className="w-full bg-[#202020] text-[#E8E8E8] px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl border border-[#333333] focus:border-[#00F5D4] focus:ring-2 focus:ring-[#00F5D4]/20 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                  >
                    {imageResolutionOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {/* Gemini 4K Notice */}
              {selectedModel === 'gemini-2.5-flash-image-preview' && (
                <div className="bg-[#202020] border border-[#00F5D4]/30 rounded-xl p-3">
                  <p className="text-[#00F5D4] text-xs sm:text-sm">
                    ✨ Gemini automatically generates high-quality 4K images
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
        {/* Loading Animation */}
        {isLoading && (
          <div className="mb-8 sm:mb-10 bg-[#2B2B2B] backdrop-blur-xl rounded-2xl sm:rounded-3xl border border-[#333333] p-6 sm:p-8 shadow-2xl">
            <div className="flex flex-col items-center justify-center py-8 sm:py-12">
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 mb-4 sm:mb-6">
                <div className="absolute inset-0 bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] rounded-full animate-pulse"></div>
                <div className="absolute inset-2 bg-[#1A1A1A] rounded-full flex items-center justify-center">
                  <SparklesIcon className="w-8 h-8 sm:w-10 sm:h-10 text-[#FF7B45] animate-spin" />
                </div>
              </div>
              <h3 className="text-[#E8E8E8] text-lg sm:text-xl font-semibold mb-2">
                Creating your masterpiece...
              </h3>
              <p className="text-[#A1A1A1] text-sm sm:text-base">
                This may take a few moments
              </p>
              <div className="mt-4 sm:mt-6 flex gap-2">
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-[#FF7B45] rounded-full animate-bounce"></div>
                <div
                  className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-[#FF9A6E] rounded-full animate-bounce"
                  style={{
                    animationDelay: '0.1s',
                  }}
                ></div>
                <div
                  className="w-2.5 h-2.5 sm:w-3 sm:h-3 bg-[#00F5D4] rounded-full animate-bounce"
                  style={{
                    animationDelay: '0.2s',
                  }}
                ></div>
              </div>
            </div>
          </div>
        )}
        {/* Loading State */}
        {!scriptLoaded && !scriptError && (
          <div className="text-center py-8 sm:py-12">
            <div className="inline-flex items-center gap-3 text-[#A1A1A1]">
              <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-[#A1A1A1] border-t-transparent rounded-full animate-spin" />
              <span className="text-base sm:text-lg">
                Loading AI service...
              </span>
            </div>
          </div>
        )}
        {/* Generated Images */}
        {generatedImages.length > 0 && (
          <div className="mt-12 sm:mt-16">
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#E8E8E8] mb-6 sm:mb-8 flex items-center gap-3"
              style={{
                textShadow: '0 0 10px rgba(255,123,69,0.0)',
              }}
            >
              <span className="bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] bg-clip-text text-transparent">
                Your Creations
              </span>
              <span className="text-[#A1A1A1] text-lg sm:text-xl">
                ({generatedImages.length})
              </span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {generatedImages.map((image) => (
                <div
                  key={image.id}
                  className="group bg-[#2B2B2B] rounded-xl sm:rounded-2xl border border-[#333333] overflow-hidden hover:border-[#FF7B45]/50 transition-all duration-300 shadow-lg hover:shadow-[rgba(255,123,69,0.2)] cursor-pointer"
                  onClick={() => setPreviewImage(image)}
                >
                  <div className="aspect-square bg-[#202020] overflow-hidden relative">
                    <img
                      src={image.element.src}
                      alt={image.prompt}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <div className="absolute bottom-3 sm:bottom-4 left-3 sm:left-4 right-3 sm:right-4 flex gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setPreviewImage(image)
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 sm:gap-2 bg-white/90 hover:bg-white text-[#1A1A1A] px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg transition-colors font-medium text-xs sm:text-sm"
                        >
                          <ZoomInIcon className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span>View</span>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            downloadImage(image)
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 sm:gap-2 bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] hover:shadow-lg hover:shadow-[rgba(255,123,69,0.4)] text-white px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg transition-all font-medium text-xs sm:text-sm"
                        >
                          <DownloadIcon className="w-3 h-3 sm:w-4 sm:h-4" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 sm:p-5">
                    <p className="text-xs sm:text-sm text-[#A1A1A1] mb-3 line-clamp-2 leading-relaxed">
                      {image.prompt}
                    </p>
                    <div className="flex flex-wrap gap-1.5 sm:gap-2 text-xs">
                      <span className="bg-[#202020] text-[#A1A1A1] px-2 sm:px-3 py-1 rounded-full border border-[#333333]">
                        {models.find((m) => m.value === image.model)?.label}
                      </span>
                      {image.imageSize && (
                        <span className="bg-[#202020] text-[#A1A1A1] px-2 sm:px-3 py-1 rounded-full border border-[#333333]">
                          {
                            imageSizeOptions.find(
                              (s) => s.value === image.imageSize,
                            )?.label
                          }
                        </span>
                      )}
                      {image.imageResolution && (
                        <span className="bg-[#202020] text-[#A1A1A1] px-2 sm:px-3 py-1 rounded-full border border-[#333333]">
                          {image.imageResolution}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      {/* Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4 sm:p-6"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-6xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 sm:-top-12 right-0 bg-[#2B2B2B] hover:bg-[#333333] text-white p-2 rounded-full transition-colors"
            >
              <XIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <div className="bg-[#2B2B2B] backdrop-blur-xl rounded-xl sm:rounded-2xl border border-[#333333] overflow-hidden">
              <img
                src={previewImage.element.src}
                alt={previewImage.prompt}
                className="w-full h-auto max-h-[60vh] sm:max-h-[70vh] object-contain"
              />
              <div className="p-4 sm:p-6 border-t border-[#333333]">
                <p className="text-[#E8E8E8] mb-3 sm:mb-4 text-sm sm:text-base md:text-lg">
                  {previewImage.prompt}
                </p>
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="flex flex-wrap gap-1.5 sm:gap-2 text-xs sm:text-sm">
                    <span className="bg-[#202020] text-[#A1A1A1] px-2 sm:px-3 py-1 rounded-full">
                      {
                        models.find((m) => m.value === previewImage.model)
                          ?.label
                      }
                    </span>
                    {previewImage.imageSize && (
                      <span className="bg-[#202020] text-[#A1A1A1] px-2 sm:px-3 py-1 rounded-full">
                        {
                          imageSizeOptions.find(
                            (s) => s.value === previewImage.imageSize,
                          )?.label
                        }
                      </span>
                    )}
                    {previewImage.imageResolution && (
                      <span className="bg-[#202020] text-[#A1A1A1] px-2 sm:px-3 py-1 rounded-full">
                        {previewImage.imageResolution}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => downloadImage(previewImage)}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 bg-gradient-to-r from-[#FF7B45] to-[#FF9A6E] hover:shadow-lg hover:shadow-[rgba(255,123,69,0.4)] text-white px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl transition-all font-medium text-sm sm:text-base"
                  >
                    <DownloadIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span>Download High Quality</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
