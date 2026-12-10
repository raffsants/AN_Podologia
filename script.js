// Custom JavaScript for Ana Nery Podologia

function efeitosOriginais($, bootstrap) {

$.easing.easeInOutCubic = (x, t, b, c, d) => {
  if ((t /= d / 2) < 1) return (c / 2) * t * t * t + b
  return (c / 2) * ((t -= 2) * t * t + 2) + b
}

$(document).ready(() => {
  $('a[href^="#"]:not([data-bs-slide])').on("click", function (event) {
    var target = $(this.getAttribute("href"))
    if (target.length) {
      event.preventDefault()
      $("html, body")
        .stop()
        .animate(
          {
            scrollTop: target.offset().top - 100,
          },
          800,
          "easeInOutCubic",
        )
    }
  })

  $(".nav-link").on("click", function (event) {
    var href = $(this).attr("href")
    var currentPage = window.location.pathname.split("/").pop() || "index.html"

    // Se o link é para a mesma página atual, faz scroll suave para o topo
    if (
      href === "#top" ||
      (href === "index.html" && (currentPage === "index.html" || currentPage === "")) ||
      (href === "contato.html" && currentPage === "contato.html") ||
      (href === "empresa.html" && currentPage === "empresa.html") ||
      (href === "produtos.html" && currentPage === "produtos.html")
    ) {
      event.preventDefault()
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      })
    }
  })

  $(window).scroll(function () {
    if ($(this).scrollTop() > 0) {
      $(".main-header").addClass("scrolled")
    } else {
      $(".main-header").removeClass("scrolled")
    }
  })

  // Instagram posts hover effect
  $(".instagram-post").hover(
    function () {
      $(this).find(".instagram-image").css("transform", "scale(1.05)")
    },
    function () {
      $(this).find(".instagram-image").css("transform", "scale(1)")
    },
  )

  // Mobile menu close on link click
  $(".navbar-nav .nav-link").on("click", () => {
    if ($.fn.collapse) $(".navbar-collapse").collapse("hide")
  })

  // Add animation to elements on scroll
  function animateOnScroll() {
    $(".content-section, .instagram-section").each(function () {
      var elementTop = $(this).offset().top
      var elementBottom = elementTop + $(this).outerHeight()
      var viewportTop = $(window).scrollTop()
      var viewportBottom = viewportTop + $(window).height()

      if (elementBottom > viewportTop && elementTop < viewportBottom) {
        $(this).addClass("animate-in")
      }
    })
  }

  // Run animation check on scroll
  $(window).scroll(animateOnScroll)

  // Run animation check on page load
  animateOnScroll()

  // Brands carousel pause on hover
  $(".brands-carousel").hover(
    function () {
      $(this).find(".brands-track").css("animation-play-state", "paused")
    },
    function () {
      $(this).find(".brands-track").css("animation-play-state", "running")
    },
  )

  // Service cards hover effects
  $(".service-card").hover(
    function () {
      $(this).find(".service-overlay").css("opacity", "1")
      $(this).find(".service-image img").css("transform", "scale(1.1)")
    },
    function () {
      $(this).find(".service-overlay").css("opacity", "0")
      $(this).find(".service-image img").css("transform", "scale(1)")
    },
  )

  // Testimonials carousel auto-play
  if ($("#testimonialsCarousel").length && bootstrap?.Carousel?.getInstance) {
    // Inicializar carrossel com Bootstrap 5
    var testimonialsCarousel = new bootstrap.Carousel(document.getElementById("testimonialsCarousel"), {
      interval: 4000,
      ride: "carousel",
    })
  }

  // Pause carousel on hover
  $("#testimonialsCarousel").hover(
    () => {
      var carousel = bootstrap?.Carousel?.getInstance?.(document.getElementById("testimonialsCarousel"))
      if (carousel) {
        carousel.pause()
      }
    },
    () => {
      var carousel = bootstrap?.Carousel?.getInstance?.(document.getElementById("testimonialsCarousel"))
      if (carousel) {
        carousel.cycle()
      }
    },
  )

  // WhatsApp floating button hover effects
  $(".whatsapp-float").hover(
    function () {
      $(this).css("transform", "scale(1.1)")
    },
    function () {
      $(this).css("transform", "scale(1)")
    },
  )
})

// Add CSS animation class
$("<style>")
  .prop("type", "text/css")
  .html(`
        .animate-in {
            animation: fadeInUp 0.8s ease-out;
        }
        
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(30px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
    `)
  .appendTo("head")
}

// O menu e os depoimentos continuam funcionando quando a apresentação está sem internet.
;(() => {
  const header = document.querySelector('.main-header')
  const botao = header?.querySelector('.navbar-toggler')
  const menu = botao && document.getElementById(botao.getAttribute('aria-controls'))
  const atualizar = () => header?.classList.toggle('scrolled', window.scrollY > 0)
  atualizar()
  window.addEventListener('scroll', atualizar, {passive:true})
  if (menu) {
    const abrir = estado => { menu.classList.toggle('show',estado); botao.setAttribute('aria-expanded',String(estado)) }
    botao.addEventListener('click', e => { e.stopPropagation(); abrir(!menu.classList.contains('show')) })
    menu.addEventListener('click',e=>{ if(e.target.closest('a')) abrir(false) })
    document.addEventListener('keydown',e=>{ if(e.key==='Escape' && menu.classList.contains('show')) {abrir(false);botao.focus()} })
  }
  const slider = document.getElementById('testimonialsCarousel')
  function iniciar() {
    if (window.jQuery) efeitosOriginais(window.jQuery,window.bootstrap)
    if (!slider || window.bootstrap?.Carousel?.getInstance) return
    const items = [...slider.querySelectorAll('.carousel-item')]
    let i = 0, t
    const mover = passo => {items[i].classList.remove('active');i=(i+passo+items.length)%items.length;items[i].classList.add('active')}
    const pausar = () => clearInterval(t)
    const tocar = () => {pausar();if (!matchMedia('(prefers-reduced-motion: reduce)').matches) t=setInterval(()=>mover(1),4000)}
    for (const link of slider.querySelectorAll('[data-bs-slide]')) link.addEventListener('click',e=>{e.preventDefault();mover(link.dataset.bsSlide==='next'?1:-1)})
    slider.addEventListener('mouseenter',pausar);slider.addEventListener('mouseleave',tocar)
    slider.addEventListener('focusin',pausar);slider.addEventListener('focusout',tocar);tocar()
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar,{once:true}); else iniciar()
})()
