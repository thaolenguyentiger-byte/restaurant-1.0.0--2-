
function renderCard(){
    console.log("Abc");
    
    const container = document.getElementById("list-card")
    let html = ""
    products.products.forEach(element => {
        html += `
            <div class="card card-border shadow-none">
                <figure>
                  <img src="${element.image}" alt="hamburger" />
                </figure>
                <div class="card-body gap-3">
                  <h5 class="card-title text-xl">${element.title}</h5>
                  <h6>Price: ${element.price}</h6>
                  <p class="mb-5">${element.description}</p>
                  <div class="card-actions">
                    <a href="Soda.html" class="btn btn-primary btn-gradient">
                      Xem chi tiết
                      <span class="icon-[tabler--arrow-right] size-5 rtl:rotate-180"></span>
                    </a>
                  </div>
                </div>
              </div>
        `
    });
    container.innerHTML = html
}
renderCard();